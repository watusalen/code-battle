import { useMemo, useState } from 'react';
import { searchGuide, type GuideHit } from './search';
import { SPRITE_BODIES, SPRITE_GUNS } from '../../core/RobotSprite';
import { CodeBlock } from '../shared/CodeBlock';
import { InlineText } from '../shared/InlineText';
import { SpritePreview } from '../shared/SpritePreview';
import { MapDrawings } from './MapDrawings';
import { CHIP_LABELS, displayCode, GUIDE, type ApiItem, type Block } from './guide';

export function DocsPage() {
  const [activeId, setActiveId] = useState(GUIDE[0].id);
  const [query, setQuery] = useState('');
  const active = GUIDE.find((section) => section.id === activeId) ?? GUIDE[0];
  const needle = query.trim().toLowerCase();

  const found = useMemo(() => searchGuide(needle), [needle]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Guia do robô</h1>
        </div>
        <input className="docs-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar: aimAt, fire, radar..." aria-label="Buscar no guia" />
      </header>

      {needle === '' ? (
        <>
          <nav className="docs-chips" aria-label="Seções do guia">
            {GUIDE.map((section, index) => (
              <button key={section.id} type="button" className={section.id === active.id ? 'chip active' : 'chip'} aria-pressed={section.id === active.id} onClick={() => setActiveId(section.id)}>
                {index + 1} {CHIP_LABELS[section.id] ?? section.title}
              </button>
            ))}
          </nav>
          <section className="docs-section">
            <h2 className="page-title" style={{ fontSize: 26 }}>
              {active.title}
            </h2>
            {active.blocks.map((block, index) => (
              <BlockView key={index} block={block} />
            ))}
          </section>
        </>
      ) : (
        <section className="docs-section">
          <h2 className="page-title" style={{ fontSize: 24 }}>
            {found.length} {found.length === 1 ? 'resultado' : 'resultados'} para “{query.trim()}”
          </h2>
          <div className="api-grid">
            {found.map((hit, index) => (
              <HitCard key={index} hit={hit} />
            ))}
          </div>
          {found.length === 0 && <p className="muted">Nada encontrado. Tente o nome de um método, como fire ou radar.</p>}
        </section>
      )}
    </>
  );
}

function BlockView({ block }: { readonly block: Block }) {
  switch (block.type) {
    case 'text':
      return (
        <>
          {block.paragraphs.map((paragraph) => (
            <p key={paragraph}>
              <InlineText text={paragraph} />
            </p>
          ))}
        </>
      );
    case 'list':
      return (
        <ul className="plain-list">
          {block.items.map((item) => (
            <li key={item}>
              <InlineText text={item} />
            </li>
          ))}
        </ul>
      );
    case 'map':
      return <MapDrawings />;
    case 'example':
      return (
        <div className="example">
          {block.title && <h3>{block.title}</h3>}
          {block.text && <p><InlineText text={block.text} /></p>}
          <CodeBlock code={displayCode(block.example)} copyable />
        </div>
      );
    case 'api':
      return (
        <div className="api-grid">
          {block.items.map((item) => (
            <ApiCard key={item.signature} item={item} />
          ))}
        </div>
      );
    case 'table':
      return <GuideTable head={block.head} rows={block.rows} />;
    case 'gallery':
      return <Gallery />;
  }
}

function HitCard({ hit }: { readonly hit: GuideHit }) {
  if (hit.kind === 'api') return <ApiCard item={hit.item} tag={hit.section} />;
  return (
    <article className="panel api-card">
      <span className="muted small">{hit.section}</span>
      {hit.kind === 'text' ? (
        <p><InlineText text={hit.text} /></p>
      ) : (
        <>
          {hit.title && <p>{hit.title}</p>}
          <CodeBlock code={displayCode(hit.example)} copyable />
        </>
      )}
    </article>
  );
}

function ApiCard({ item, tag }: { readonly item: ApiItem; readonly tag?: string }) {
  return (
    <article className="panel api-card">
      <code className="sig" style={{ alignSelf: 'flex-start' }}>
        {item.signature}
      </code>
      {tag && <span className="muted small">{tag}</span>}
      <p>
        <InlineText text={item.what} />
      </p>
      {item.careful && (
        <p className="callout">
          <b>Cuidado:</b> <InlineText text={item.careful} />
        </p>
      )}
      {item.example && <CodeBlock code={displayCode(item.example)} copyable />}
    </article>
  );
}

function GuideTable({ head, rows }: Pick<Extract<Block, { type: 'table' }>, 'head' | 'rows'>) {
  const columns = head.filter((title) => title !== undefined);
  return (
    <div className="panel table-scroll">
      <table className="reference-table">
        <thead>
          <tr>
            {columns.map((title) => (
              <th key={title}>{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.slice(0, columns.length).map((cell, index) => (
                <td key={index}>{index === 0 ? <code>{cell}</code> : <InlineText text={cell ?? ''} />}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Gallery() {
  return (
    <div className="sprite-gallery">
      {SPRITE_BODIES.flatMap((body) =>
        SPRITE_GUNS.map((gun) => (
          <figure key={`${body}-${gun}`}>
            <SpritePreview appearance={{ sprite: { body, gun }, color: '#ffd43b' }} size={72} />
            <figcaption>
              <code>
                {body} + {gun}
              </code>
            </figcaption>
          </figure>
        )),
      )}
    </div>
  );
}
