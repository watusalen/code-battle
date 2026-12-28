import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, acceptCompletion, snippetCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, redoDepth, undo, undoDepth } from '@codemirror/commands';
import { javascript, localCompletionSource } from '@codemirror/lang-javascript';
import { bracketMatching, ensureSyntaxTree, HighlightStyle, indentOnInput, indentRange, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { linter, lintGutter, lintKeymap, type Diagnostic } from '@codemirror/lint';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { EditorView, highlightActiveLine, highlightActiveLineGutter, hoverTooltip, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { findSyntaxProblems } from '../../workshop/RobotCompiler';
import type { EditorPlace } from '../../workshop/editingStorage';
import { splitCode } from '../shared/inlineCode';
import { REACTIONS, ROBOT_METHODS, suggestMembers, type Suggestion } from './robotApi';

export interface EditorHandle {
  /** Selects a line, counted from 1, and brings it into view. */
  readonly goToLine: (line: number) => void;
  /** Called when the editor is shown again: puts whoever was writing back where they stopped. */
  readonly comeBack: () => void;
}

interface CodeEditorProps {
  /** The code to open. Read only once: from then on the editor is the one that knows. */
  readonly value: string;
  /** Where to open the code. Read only once. */
  readonly place?: EditorPlace;
  readonly onPlace: (place: EditorPlace) => void;
  readonly onChange: (value: string) => void;
  /** Ctrl+S (or Cmd+S): the reflex of anyone who has used a code editor. */
  readonly onSave: () => void;
}

/** Long enough not to complain about a line the student is still writing. */
const LINT_DELAY_MS = 900;

const PORTUGUESE = EditorState.phrases.of({
  Find: 'Buscar',
  Replace: 'Trocar por',
  next: 'próximo',
  previous: 'anterior',
  all: 'todos',
  'match case': 'maiúsculas',
  'by word': 'palavra inteira',
  regexp: 'regex',
  replace: 'trocar',
  'replace all': 'trocar todos',
  close: 'fechar',
  'Go to line': 'Ir para a linha',
  go: 'ir',
  Completions: 'Sugestões',
  Diagnostics: 'Erros',
  'No diagnostics': 'Nenhum erro',
});

/** The same colours as the examples of the tutorial and the guide. */
const COLORS = HighlightStyle.define([
  { tag: tags.comment, color: '#5d6678', fontStyle: 'italic' },
  { tag: [tags.string, tags.special(tags.string)], color: '#16803c' },
  { tag: [tags.keyword, tags.modifier, tags.self, tags.null, tags.bool, tags.operatorKeyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], color: '#6a45f0' },
  { tag: tags.number, color: '#b83c0a' },
  { tag: [tags.typeName, tags.className], color: '#1d57c9' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.definition(tags.propertyName)], color: '#9a5b00' },
]);

function describe({ signature, info, careful }: Suggestion): HTMLElement {
  const box = document.createElement('div');
  box.className = 'editor-help';
  const title = document.createElement('code');
  title.textContent = signature;
  box.append(title);
  for (const text of [info, careful && `Cuidado: ${careful}`]) {
    if (!text) continue;
    const paragraph = document.createElement('p');
    for (const part of splitCode(text)) {
      if (!part.code) {
        paragraph.append(part.text);
        continue;
      }
      const code = document.createElement('code');
      code.className = 'inline-code';
      code.textContent = part.text;
      paragraph.append(code);
    }
    box.append(paragraph);
  }
  return box;
}

const toCompletion = (suggestion: Suggestion): Completion => snippetCompletion(suggestion.insert, { label: suggestion.label, type: suggestion.kind, info: () => describe(suggestion) });

const TEMPLATES: readonly Completion[] = [
  snippetCompletion('if (${condição}) {\n\t${}\n}', { label: 'if', detail: 'se', type: 'keyword' }),
  snippetCompletion('if (${condição}) {\n\t${}\n} else {\n\t\n}', { label: 'if else', detail: 'se, senão', type: 'keyword' }),
  snippetCompletion('for (let ${i} = 0; ${i} < ${4}; ${i}++) {\n\t${}\n}', { label: 'for', detail: 'repetir algumas vezes', type: 'keyword' }),
  ...['const', 'let', 'return', 'private', 'this', 'true', 'false'].map((label): Completion => ({ label, type: 'keyword' })),
];

const METHODS_TO_WRITE: readonly Completion[] = [snippetCompletion('run(): void {\n\t${}\n}', { label: 'run', type: 'method' }), ...REACTIONS.map(toCompletion)];
/** A word alone at the first level of a class: the place where a method starts. */
const START_OF_MEMBER = /^(?: {1,2}|\t)\w*$/;

function completeMembers(context: CompletionContext): CompletionResult | null {
  const line = context.state.doc.lineAt(context.pos);
  const found = suggestMembers(line.text.slice(0, context.pos - line.from), context.state.doc.toString());
  return found && { from: context.pos - found.typed.length, options: found.options.map(toCompletion), validFor: /^\w*$/ };
}

function completeWords(context: CompletionContext): CompletionResult | null {
  const word = context.matchBefore(/[\w.]+/);
  if (!word || word.text.includes('.') || /^\d/.test(word.text)) return null;
  const line = context.state.doc.lineAt(context.pos);
  const startsMember = START_OF_MEMBER.test(line.text.slice(0, context.pos - line.from));
  return { from: word.from, options: startsMember ? [...METHODS_TO_WRITE, ...TEMPLATES] : TEMPLATES, validFor: /^\w*$/ };
}

/** Resting the mouse on this.aimAt, or on the name of a reaction, shows what the guide says about it. */
const methodHelp = hoverTooltip((view, position) => {
  const line = view.state.doc.lineAt(position);
  for (const match of line.text.matchAll(/(\bthis\.|^\s*)(\w+)/g)) {
    const from = line.from + match.index + match[1].length;
    const to = from + match[2].length;
    if (position < from || position > to) continue;
    const method = (match[1] === 'this.' ? ROBOT_METHODS : REACTIONS).find((item) => item.label === match[2]);
    return method ? { pos: from, end: to, above: true, create: () => ({ dom: describe(method) }) } : null;
  }
  return null;
});

const syntaxLinter = linter(
  async (view): Promise<Diagnostic[]> => {
    const { length } = view.state.doc;
    const problems = await findSyntaxProblems(view.state.doc.toString()).catch(() => []);
    return problems.map(({ from, to, message }) => {
      // The mark needs at least one character to be seen, even when the mistake is at the very end.
      const start = Math.min(from, Math.max(0, length - 1));
      return { from: start, to: Math.min(length, Math.max(to, start + 1)), severity: 'error', message };
    });
  },
  { delay: LINT_DELAY_MS },
);

/** Fixes the indentation of the whole file, as one step that Ctrl+Z undoes. */
function tidy(view: EditorView): void {
  ensureSyntaxTree(view.state, view.state.doc.length, 1000);
  view.dispatch({ changes: indentRange(view.state, 0, view.state.doc.length), userEvent: 'indent' });
  view.focus();
}

/** The code editor of the workshop (CodeMirror). Give it a `key` per robot: each one keeps its own undo history. */
export const CodeEditor = forwardRef<EditorHandle, CodeEditorProps>(function CodeEditor({ value, place, onChange, onPlace, onSave }, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onPlace, onSave });
  handlers.current = { onChange, onPlace, onSave };
  const initialValue = useRef(value);
  const placeRef = useRef(place);
  const wasWriting = useRef(false);
  const [steps, setSteps] = useState({ undo: false, redo: false });

  useEffect(() => {
    if (!hostRef.current) return;
    const save = () => {
      handlers.current.onSave();
      return true;
    };
    const notePlace = (view: EditorView) => {
      // A hidden editor has no height: what it says about the scroll is not where the student was.
      if (view.scrollDOM.clientHeight === 0) return;
      placeRef.current = { cursor: view.state.selection.main.head, top: view.lineBlockAtHeight(view.scrollDOM.scrollTop).from };
      handlers.current.onPlace(placeRef.current);
    };
    const inside = (position = 0) => Math.min(position, initialValue.current.length);
    const view = new EditorView({
      parent: hostRef.current,
      doc: initialValue.current,
      selection: { anchor: inside(placeRef.current?.cursor) },
      scrollTo: placeRef.current && EditorView.scrollIntoView(inside(placeRef.current.top), { y: 'start', yMargin: 0 }),
      extensions: [
        PORTUGUESE,
        keymap.of([
          { key: 'Mod-s', run: save, preventDefault: true },
          { key: 'Ctrl-s', run: save, preventDefault: true },
          { key: 'Tab', run: acceptCompletion },
          ...closeBracketsKeymap,
          ...completionKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...lintKeymap,
          ...defaultKeymap,
          indentWithTab,
        ]),
        lineNumbers(),
        lintGutter(),
        history(),
        javascript({ typescript: true }),
        syntaxHighlighting(COLORS),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({ override: [completeMembers, completeWords, localCompletionSource] }),
        methodHelp,
        syntaxLinter,
        highlightActiveLine(),
        highlightActiveLineGutter(),
        highlightSelectionMatches(),
        EditorView.contentAttributes.of({ 'aria-label': 'Código do robô', 'aria-description': 'Ctrl+S salva e valida. Tab indenta; para sair do editor pelo teclado, aperte Esc e depois Tab.' }),
        EditorView.domEventHandlers({
          scroll: (_event, view) => notePlace(view),
          focus: () => void (wasWriting.current = true),
        }),
        EditorView.updateListener.of((update) => {
          if (update.selectionSet || update.docChanged) notePlace(update.view);
          if (!update.docChanged) return;
          handlers.current.onChange(update.state.doc.toString());
          setSteps({ undo: undoDepth(update.state) > 0, redo: redoDepth(update.state) > 0 });
        }),
      ],
    });
    viewRef.current = view;
    return () => {
      viewRef.current = null;
      view.destroy();
    };
  }, []);

  useImperativeHandle(ref, () => ({
    comeBack: () => {
      const view = viewRef.current;
      const place = placeRef.current;
      if (!view || !place) return;
      // Some browsers forget the scroll of what was hidden.
      if (view.scrollDOM.scrollTop === 0 && place.top > 0) {
        view.dispatch({ effects: EditorView.scrollIntoView(Math.min(place.top, view.state.doc.length), { y: 'start', yMargin: 0 }) });
      }
      // On a phone, focusing would open the keyboard over the code.
      if (wasWriting.current && window.matchMedia('(pointer: fine)').matches) view.focus();
    },
    goToLine: (number) => {
      const view = viewRef.current;
      if (!view) return;
      const line = view.state.doc.line(Math.min(Math.max(number, 1), view.state.doc.lines));
      view.dispatch({ selection: { anchor: line.from, head: line.to }, effects: EditorView.scrollIntoView(line.from, { y: 'center' }) });
      view.focus();
    },
  }));

  const run = (command: (view: EditorView) => unknown) => () => {
    if (!viewRef.current) return;
    command(viewRef.current);
    viewRef.current.focus();
  };

  return (
    <>
      <div className="editor-tools" role="toolbar" aria-label="Ferramentas do editor">
        <button type="button" disabled={!steps.undo} title="Ctrl+Z" onClick={run(undo)}>
          Desfazer
        </button>
        <button type="button" disabled={!steps.redo} title="Ctrl+Y" onClick={run(redo)}>
          Refazer
        </button>
        <button type="button" title="Acerta os espaços no começo das linhas" onClick={run(tidy)}>
          Organizar
        </button>
      </div>
      <div ref={hostRef} className="editor" />
    </>
  );
});
