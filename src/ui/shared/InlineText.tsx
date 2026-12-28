import { splitCode } from './inlineCode';

/** A sentence whose `marked` pieces are shown as code. */
export function InlineText({ text }: { readonly text: string }) {
  return (
    <>
      {splitCode(text).map((part, index) =>
        part.code ? (
          <code key={index} className="inline-code">
            {part.text}
          </code>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
