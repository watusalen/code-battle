import { useEffect, useRef, useState } from 'react';

interface GuideSearchProps {
  readonly query: string;
  readonly onChange: (query: string) => void;
}

/** A magnifying glass that opens into the search field, ready to type. */
export function GuideSearch({ query, onChange }: GuideSearchProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** Whoever closes with the keyboard or the ✕ goes back to the glass; whoever clicks elsewhere stays there. */
  const returnFocus = useRef(false);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      buttonRef.current?.focus();
    }
  }, [open]);

  const close = () => {
    returnFocus.current = true;
    onChange('');
    setOpen(false);
  };

  if (!open) {
    return (
      <button ref={buttonRef} type="button" className="search-button" aria-label="Buscar no guia" title="Buscar no guia" onClick={() => setOpen(true)}>
        <SearchIcon />
      </button>
    );
  }

  return (
    <div
      className="search-field"
      role="search"
      onBlur={(event) => {
        // An empty field left behind folds back; one with text stays, or the results would vanish.
        if (query.trim() === '' && !event.currentTarget.contains(event.relatedTarget)) {
          onChange('');
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <SearchIcon />
      <input ref={inputRef} type="search" value={query} onChange={(event) => onChange(event.target.value)} placeholder="aimAt, fire, radar..." aria-label="Buscar no guia" />
      <button type="button" className="search-close" aria-label="Fechar a busca" onMouseDown={(event) => event.preventDefault()} onClick={close}>
        ✕
      </button>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </svg>
  );
}
