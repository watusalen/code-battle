import { displayCode, GUIDE, type Example } from './guide';
import type { ApiItem } from './guide';
import { withoutMarks } from '../shared/inlineCode';

export type GuideHit =
  | { readonly kind: 'api'; readonly section: string; readonly item: ApiItem }
  | { readonly kind: 'text'; readonly section: string; readonly text: string }
  | { readonly kind: 'example'; readonly section: string; readonly title?: string; readonly example: Example };

const MAX_HITS = 40;

/** Lower case and without accents, so "angulo" finds "ângulo". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function allHits(): { hit: GuideHit; haystack: string }[] {
  return GUIDE.flatMap((section) =>
    section.blocks.flatMap((block): { hit: GuideHit; haystack: string }[] => {
      const base = { section: section.title };
      switch (block.type) {
        case 'api':
          return block.items.map((item) => ({
            hit: { kind: 'api', ...base, item },
            haystack: `${item.signature} ${item.what} ${item.careful ?? ''} ${item.example ? displayCode(item.example) : ''}`,
          }));
        case 'text':
          return block.paragraphs.map((text) => ({ hit: { kind: 'text', ...base, text }, haystack: text }));
        case 'list':
          return block.items.map((text) => ({ hit: { kind: 'text', ...base, text }, haystack: text }));
        case 'table':
          return block.rows.map((row) => {
            const text = [`\`${row[0]}\``, ...row.slice(1).filter((cell) => cell !== undefined)].join(' — ');
            return { hit: { kind: 'text', ...base, text }, haystack: text };
          });
        case 'example':
          return [{ hit: { kind: 'example', ...base, title: block.title, example: block.example }, haystack: `${block.title ?? ''} ${displayCode(block.example)}` }];
        default:
          return [];
      }
    }),
  );
}

/** Everything in the guide that contains every word of the query (accents and case ignored). */
export function searchGuide(query: string): GuideHit[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return allHits()
    .filter(({ haystack }) => {
      const text = fold(withoutMarks(haystack));
      return words.every((word) => text.includes(word));
    })
    .map(({ hit }) => hit)
    .slice(0, MAX_HITS);
}
