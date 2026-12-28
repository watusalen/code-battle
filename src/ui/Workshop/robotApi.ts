import { GUIDE, type ApiItem } from '../Docs/guide';

export interface Suggestion {
  /** What the student reads and searches by. */
  readonly label: string;
  /** What is typed, with the values to fill in marked as in the editor's snippets: aimAt(${posição}). */
  readonly insert: string;
  readonly signature: string;
  readonly info: string;
  readonly careful?: string;
  readonly kind: 'method' | 'property';
}

const METHOD = /^(\w+)\((.*)\)$/;

function fromApi(item: ApiItem): Suggestion[] {
  const match = METHOD.exec(item.signature);
  if (!match) return [];
  const [, label, parameters] = match;
  const filled = parameters === '' ? '' : parameters.split(', ').map((name) => `\${${name}}`).join(', ');
  return [{ label, insert: `${label}(${filled})`, signature: item.signature, info: item.what, careful: item.careful, kind: 'method' }];
}

const property = (label: string, info: string): Suggestion => ({ label, insert: label, signature: label, info, kind: 'property' });

function apiOf(owner: 'Robot' | 'Position'): Suggestion[] {
  return GUIDE.flatMap((section) => section.blocks).flatMap((block) => (block.type === 'api' && block.owner === owner ? block.items.flatMap(fromApi) : []));
}

/** What the editor knows comes from the guide, so the two never disagree. */
const isReaction = ({ label }: Suggestion): boolean => /^on[A-Z]/.test(label);
export const ROBOT_METHODS: readonly Suggestion[] = apiOf('Robot').filter((method) => !isReaction(method));
/** Methods the student writes and the game calls: what is typed is the whole method, ready to fill in. */
export const REACTIONS: readonly Suggestion[] = apiOf('Robot')
  .filter(isReaction)
  .map((reaction) => ({ ...reaction, insert: `${reaction.signature}: void {\n\t\${}\n}` }));
export const POSITION_MEMBERS: readonly Suggestion[] = [property('x', 'Aumenta para a direita.'), property('y', 'Aumenta para baixo.'), ...apiOf('Position')];
const CONTACT_ROWS = GUIDE.filter((section) => section.id === 'contato')
  .flatMap((section) => section.blocks)
  .flatMap((block) => (block.type === 'table' ? block.rows : []));
export const CONTACT_FIELDS: readonly Suggestion[] = CONTACT_ROWS.filter(([field]) => !field.includes('.')).map(([field, info]) => property(field, info));
const fieldsOf = (owner: string): Suggestion[] => CONTACT_ROWS.filter(([field]) => field.startsWith(`${owner}.`)).map(([field, info]) => property(field.slice(owner.length + 1), info));

/** What each reaction receives, by the name of its type. */
const FIELDS_BY_TYPE: Readonly<Record<string, readonly Suggestion[]>> = {
  RadarContact: CONTACT_FIELDS,
  BulletContact: fieldsOf('bullet'),
  WallContact: fieldsOf('wall'),
  TargetContact: fieldsOf('target'),
};
const TYPE_BY_REACTION = new Map(REACTIONS.flatMap(({ label, signature }) => (/: (\w+)\)$/.exec(signature) ?? []).slice(1).map((type) => [label, type] as const)));

const NOT_MEMBERS = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'constructor', 'super', 'function', 'run']);
const OWN_METHOD = /^[ \t]*(?:(?:private|protected|public|static|override|async)\s+)*([A-Za-z_]\w*)\s*\(([^()]*)\)[^;{\n]*\{/gm;
const OWN_FIELD = /^[ \t]*(?:(?:private|protected|public|static|readonly)\s+)+([A-Za-z_]\w*)\s*[!?]?\s*[:=;]/gm;

/** The attributes and methods the student wrote in the file. */
function ownMembers(source: string): Suggestion[] {
  const known = new Set([...ROBOT_METHODS, ...REACTIONS].map((method) => method.label));
  const found = new Map<string, Suggestion>();
  for (const [, name, parameters] of source.matchAll(OWN_METHOD)) {
    if (NOT_MEMBERS.has(name) || known.has(name)) continue;
    const names = parameters.split(',').map((parameter) => parameter.split(':')[0].trim()).filter(Boolean);
    found.set(name, { label: name, insert: `${name}(${names.map((item) => `\${${item}}`).join(', ')})`, signature: `${name}(${names.join(', ')})`, info: 'Método escrito por você neste arquivo.', kind: 'method' });
  }
  for (const [, name] of source.matchAll(OWN_FIELD)) found.set(name, property(name, 'Atributo criado por você neste arquivo.'));
  return [...found.values()];
}

const POSITION_SOURCES = 'getPosition|predictPosition|translate';

/** Guesses what a variable holds from the way it was created. Null when there is no clue: better silent than wrong. */
function membersOf(name: string, source: string): readonly Suggestion[] | null {
  if (name === 'position') return POSITION_MEMBERS;
  const created = (methods: string) => new RegExp(`\\b${name}\\s*(?::[^=\\n]+)?=[^\\n;]*\\.(?:${methods})\\(`).test(source);
  const annotated = (type: string) => new RegExp(`\\b${name}\\s*[?]?\\s*:\\s*${type}\\b`).test(source);
  if (created(POSITION_SOURCES) || annotated('Position')) return POSITION_MEMBERS;
  const type = Object.keys(FIELDS_BY_TYPE).find(annotated);
  if (type) return FIELDS_BY_TYPE[type];
  // onHitWall(parede) without a type: the reaction itself tells what it receives.
  const [, reaction] = new RegExp(`\\b(on[A-Z]\\w*)\\s*\\(\\s*${name}\\s*\\)`).exec(source) ?? [];
  return FIELDS_BY_TYPE[TYPE_BY_REACTION.get(reaction) ?? ''] ?? null;
}

/** What can come after the dot, given the text up to the caret and the whole file. */
export function suggestMembers(before: string, source: string): { readonly typed: string; readonly options: readonly Suggestion[] } | null {
  const match = /([A-Za-z_]\w*)(\(\))?[!?]?\.(\w*)$/.exec(before);
  if (!match) return null;
  const [, owner, call, typed] = match;
  let options: readonly Suggestion[] | null;
  if (call) options = owner === 'getPosition' ? POSITION_MEMBERS : null;
  else if (owner === 'this') options = [...ownMembers(source), ...ROBOT_METHODS];
  else options = membersOf(owner, source);
  return options && { typed, options };
}
