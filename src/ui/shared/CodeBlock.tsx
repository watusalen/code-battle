import { useMemo } from 'react';
import { tokenizeLines, type Token } from './highlight';

export function HighlightedLines({ lines }: { readonly lines: readonly (readonly Token[])[] }) {
  return (
    <>
      {lines.map((tokens, index) => (
        <div key={index} className="code-line">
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

export function CodeBlock({ code }: { readonly code: string }) {
  const lines = useMemo(() => tokenizeLines(code.trimEnd()), [code]);
  return (
    <pre className="code-block">
      <code>
        <HighlightedLines lines={lines} />
      </code>
    </pre>
  );
}
