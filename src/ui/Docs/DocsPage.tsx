import { useState } from 'react';
import { GuideContent } from './GuideContent';
import { GuideSearch } from './GuideSearch';
import { CHIP_LABELS, GUIDE } from './guide';

export function DocsPage() {
  const [activeId, setActiveId] = useState(GUIDE[0].id);
  const [query, setQuery] = useState('');

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Guia do robô</h1>
        </div>
        <GuideSearch query={query} onChange={setQuery} />
      </header>

      {query.trim() === '' && (
        <nav className="docs-chips" aria-label="Seções do guia">
          {GUIDE.map((section, index) => (
            <button key={section.id} type="button" className={section.id === activeId ? 'chip active' : 'chip'} aria-pressed={section.id === activeId} onClick={() => setActiveId(section.id)}>
              {index + 1} {CHIP_LABELS[section.id] ?? section.title}
            </button>
          ))}
        </nav>
      )}
      <GuideContent sectionId={activeId} query={query} />
    </>
  );
}
