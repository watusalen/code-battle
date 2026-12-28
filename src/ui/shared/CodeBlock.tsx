import { useEffect, useMemo, useState } from 'react';
import { tokenizeLines, type Token } from './highlight';

interface HighlightedLinesProps {
  readonly lines: readonly (readonly Token[])[];
  /** Line numbers (from 1) to mark as wrong. */
  readonly errorLines?: readonly number[];
}

export function HighlightedLines({ lines, errorLines = [] }: HighlightedLinesProps) {
  return (
    <>
      {lines.map((tokens, index) => (
        <div key={index} className={errorLines.includes(index + 1) ? 'code-line has-error' : 'code-line'}>
          {tokens.map((token, tokenIndex) => (
            <span key={tokenIndex} className={`tok-${token.kind}`}>
              {token.text}
            </span>
          ))}
          {tokens.length === 0 && ' '}
        </div>
      ))}
    </>
  );
}

const COPIED_MESSAGE_MS = 2000;

/** Copies the example and says so on the button itself, where the eyes already are. */
function CopyButton({ code }: { readonly code: string }) {
  const [outcome, setOutcome] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (outcome === null) return;
    const timer = setTimeout(() => setOutcome(null), COPIED_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [outcome]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setOutcome('copied');
    } catch {
      setOutcome('failed');
    }
  };

  return (
    <button type="button" className="copy-button" onClick={copy}>
      <span role="status">{outcome === 'copied' ? 'Copiado!' : outcome === 'failed' ? 'Não deu para copiar' : 'Copiar'}</span>
    </button>
  );
}

/** `copyable` is for code meant to be reused on its own; the tutorial opens its code in the workshop instead. */
export function CodeBlock({ code, copyable = false }: { readonly code: string; readonly copyable?: boolean }) {
  const lines = useMemo(() => tokenizeLines(code.trimEnd()), [code]);
  const block = (
    <pre className="code-block">
      <code>
        <HighlightedLines lines={lines} />
      </code>
    </pre>
  );
  if (!copyable) return block;
  return (
    <div className="code-frame">
      {block}
      <CopyButton code={code.trimEnd()} />
    </div>
  );
}
