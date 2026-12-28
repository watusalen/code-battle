import { describe, expect, it } from 'vitest';
import { GUIDE } from '../src/ui/Docs/guide';
import { searchGuide } from '../src/ui/Docs/search';
import { markCode, splitCode, withoutMarks } from '../src/ui/shared/inlineCode';
import { TUTORIAL_STEPS } from '../src/workshop/tutorialSteps';

/** Every sentence of the tutorial and the guide. The first cell of a table is always shown as code. */
const sentences = [
  ...TUTORIAL_STEPS.flatMap((step) => step.text),
  ...GUIDE.flatMap((section) =>
    section.blocks.flatMap((block): string[] => {
      switch (block.type) {
        case 'text':
          return [...block.paragraphs];
        case 'list':
          return [...block.items];
        case 'api':
          return block.items.flatMap((item) => [item.what, item.careful ?? '']);
        case 'table':
          return block.rows.flatMap((row) => row.slice(1).map((cell) => cell ?? ''));
        case 'example':
          return [block.text ?? ''];
        default:
          return [];
      }
    }),
  ),
];

describe('code inside sentences', () => {
  it('splits a sentence into prose and code', () => {
    expect(splitCode('Use `fire()` com `true`.')).toEqual([
      { text: 'Use ', code: false },
      { text: 'fire()', code: true },
      { text: ' com ', code: false },
      { text: 'true', code: true },
      { text: '.', code: false },
    ]);
  });

  it('marks calls in the messages of the game, and leaves the rest alone', () => {
    expect(markCode('Implemente o método executeTurn(): é nele')).toBe('Implemente o método `executeTurn()`: é nele');
    expect(markCode('Erro de sintaxe: falta uma expressão aqui.')).toBe('Erro de sintaxe: falta uma expressão aqui.');
  });

  it('closes every mark, and leaves no code loose in the tutorial or the guide', () => {
    expect(sentences.filter((text) => text.split('`').length % 2 === 0)).toEqual([]);
    const loose = sentences.filter((text) =>
      splitCode(text).some((part) => !part.code && /\w\(|\b(?:undefined|true|false|private|super|extends|this)\b|[a-z][A-Z]/.test(part.text)),
    );
    expect(loose).toEqual([]);
  });

  it('is found by a search that crosses a mark', () => {
    expect(withoutMarks('o `fire()` não')).toBe('o fire() não');
    expect(searchGuide('fire()').length).toBeGreaterThan(0);
    expect(searchGuide('`')).toEqual([]);
  });
});
