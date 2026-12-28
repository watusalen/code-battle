import { useEffect, useRef, useState } from 'react';
import { GuideContent } from './GuideContent';
import { GuideSearch } from './GuideSearch';
import { CHIP_LABELS, GUIDE } from './guide';

interface GuidePanelProps {
  readonly sectionId: string;
  readonly onSection: (id: string) => void;
  readonly onClose: () => void;
}

/** The guide beside the code, so that looking something up does not mean leaving the editor. */
export function GuidePanel({ sectionId, onSection, onClose }: GuidePanelProps) {
  const [query, setQuery] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => setQuery(''), [sectionId]);
  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [sectionId, query]);

  return (
    <aside
      ref={panelRef}
      className="panel guide-panel"
      aria-label="Guia"
      tabIndex={-1}
      onKeyDown={(event) => {
        // In the search field, Esc closes only the search.
        if (event.key === 'Escape' && !(event.target instanceof HTMLInputElement)) onClose();
      }}
    >
      <header className="guide-panel-head">
        <select className="guide-panel-section" aria-label="Seção do guia" value={sectionId} onChange={(event) => onSection(event.target.value)}>
          {GUIDE.map((section, index) => (
            <option key={section.id} value={section.id}>
              {index + 1} {CHIP_LABELS[section.id] ?? section.title}
            </option>
          ))}
        </select>
        <button type="button" className="button guide-panel-close" onClick={onClose}>
          Fechar
        </button>
        <GuideSearch query={query} onChange={setQuery} />
      </header>
      <div ref={contentRef} className="guide-panel-content">
        <GuideContent sectionId={sectionId} query={query} />
      </div>
    </aside>
  );
}
