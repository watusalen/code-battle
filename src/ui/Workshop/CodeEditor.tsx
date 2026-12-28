import { useMemo, useRef, type KeyboardEvent, type Ref } from 'react';
import { HighlightedLines } from '../shared/CodeBlock';
import { tokenizeLines } from '../shared/highlight';

interface CodeEditorProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Ctrl+S (or Cmd+S): the reflex of anyone who has used a code editor. */
  readonly onSave: () => void;
  readonly errorLines: readonly number[];
  readonly inputRef: Ref<HTMLTextAreaElement>;
}

/** Puts the caret at the start of a line and scrolls it into view. */
export function goToLine(input: HTMLTextAreaElement, line: number): void {
  const lines = input.value.split('\n');
  const target = Math.min(line, lines.length) - 1;
  const start = lines.slice(0, target).reduce((sum, text) => sum + text.length + 1, 0);
  input.focus();
  input.setSelectionRange(start, start + lines[target].length);
  const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
  input.scrollTop = Math.max(0, target * lineHeight - input.clientHeight / 2);
  input.scrollLeft = 0;
}

const INDENT = '  ';

/**
 * Replaces the current selection as if the user had typed the text, which keeps the browser's undo history.
 * `execCommand` is deprecated but is still the only way to do that; when it is unavailable the text is
 * changed directly (undo then stops at this edit).
 */
function typeText(input: HTMLTextAreaElement, text: string, onChange: (value: string) => void): void {
  if (document.execCommand?.('insertText', false, text)) return;
  const { selectionStart, selectionEnd, value } = input;
  onChange(value.slice(0, selectionStart) + text + value.slice(selectionEnd));
}

/**
 * A plain textarea with a syntax-coloured copy of the text painted behind it.
 * The textarea's own text is transparent, so the user types "on top of" the colours.
 */
export function CodeEditor({ value, onChange, onSave, errorLines, inputRef }: CodeEditorProps) {
  const backdropRef = useRef<HTMLPreElement>(null);
  const lines = useMemo(() => tokenizeLines(value), [value]);

  /** Tab indents: at the caret it inserts two spaces, over a selection it indents every selected line. */
  const handleKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      onSave();
      return;
    }
    if (event.key !== 'Tab' || event.shiftKey) return;
    event.preventDefault();
    const input = event.currentTarget;
    if (input.selectionStart === input.selectionEnd) {
      typeText(input, INDENT, onChange);
      return;
    }
    const blockStart = value.lastIndexOf('\n', input.selectionStart - 1) + 1;
    const indented = value.slice(blockStart, input.selectionEnd).replace(/^/gm, INDENT);
    input.setSelectionRange(blockStart, input.selectionEnd);
    typeText(input, indented, onChange);
    input.setSelectionRange(blockStart, blockStart + indented.length);
  };

  return (
    <div className="editor">
      <pre ref={backdropRef} className="editor-layer editor-backdrop" aria-hidden="true">
        <div className="editor-lines">
          <HighlightedLines lines={lines} errorLines={errorLines} />
        </div>
      </pre>
      <textarea
        ref={inputRef}
        className="editor-layer editor-input"
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-label="Código do robô"
        aria-description="Tab indenta. Ctrl+S salva e valida. Para sair do editor pelo teclado, use Shift+Tab."
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKey}
        onScroll={(event) => {
          if (!backdropRef.current) return;
          backdropRef.current.scrollTop = event.currentTarget.scrollTop;
          backdropRef.current.scrollLeft = event.currentTarget.scrollLeft;
        }}
      />
    </div>
  );
}
