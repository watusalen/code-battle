import { useState } from 'react';
import type { RobotBlueprint, Roster } from '../../robots/RobotCatalog';
import { SpritePreview } from '../shared/SpritePreview';

interface RosterPanelProps {
  readonly catalog: readonly RobotBlueprint[];
  readonly roster: Roster;
  /** True while a battle is in progress. */
  readonly locked: boolean;
  readonly onChange: (roster: Roster) => void;
  /** New seed, new random starting spots. */
  readonly onNewBattle: () => void;
}

/** Ceilings that keep a typo (a 9 too many) from freezing the page: workers are heavy. */
export const MAX_PER_ROBOT = 30;
export const MAX_IN_ARENA = 80;
/** From here on a battle may get slow, mostly with robots from the workshop (each runs in its own worker). */
const CROWD_WARNING_FROM = 20;

/** The count a robot may have, given how many of the others are already in: a number plus whether it had to be cut. */
export function limitCount(requested: number, othersTotal: number): { count: number; cut: boolean } {
  const wanted = Number.isFinite(requested) ? Math.max(0, Math.floor(requested)) : 0;
  const allowed = Math.max(0, Math.min(MAX_PER_ROBOT, MAX_IN_ARENA - othersTotal));
  return { count: Math.min(wanted, allowed), cut: wanted > allowed };
}

export function RosterPanel({ catalog, roster, locked, onChange, onNewBattle }: RosterPanelProps) {
  const total = catalog.reduce((sum, blueprint) => sum + (roster[blueprint.id] ?? 0), 0);
  // What the user is typing right now (it may be empty); it goes away when the field loses focus.
  const [typing, setTyping] = useState<Readonly<Record<string, string>>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const step = (id: string, change: number) => {
    const { count } = limitCount((roster[id] ?? 0) + change, total - (roster[id] ?? 0));
    setNotice(null);
    onChange({ ...roster, [id]: count });
  };

  const type = (id: string, raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    const { count, cut } = limitCount(digits === '' ? 0 : Number(digits), total - (roster[id] ?? 0));
    setTyping({ ...typing, [id]: cut ? String(count) : digits });
    setNotice(cut ? `O máximo é ${MAX_PER_ROBOT} de cada robô e ${MAX_IN_ARENA} na arena. Usei ${count}.` : null);
    onChange({ ...roster, [id]: count });
  };

  const stopTyping = (id: string) => {
    const { [id]: _done, ...rest } = typing;
    setTyping(rest);
  };

  return (
    <div className="panel">
      <h2 className="panel-title">
        Participantes <span className="muted small">{total} na arena</span>
      </h2>
      <ul className="roster">
        {catalog.map((blueprint) => (
          <li key={blueprint.id}>
            <SpritePreview appearance={blueprint.preview.appearance} size={32} />
            <span className="roster-name">
              {blueprint.preview.label}
              <code title={blueprint.className}>{blueprint.builtIn ? blueprint.className : `${blueprint.className} (seu)`}</code>
            </span>
            <span className="stepper" role="group" aria-label={blueprint.preview.label}>
            <button type="button" disabled={locked || (roster[blueprint.id] ?? 0) === 0} aria-label={`Tirar um ${blueprint.preview.label}`} onClick={() => step(blueprint.id, -1)}>
              −
            </button>
            <input
              className="count-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={typing[blueprint.id] ?? String(roster[blueprint.id] ?? 0)}
              disabled={locked}
              onChange={(event) => type(blueprint.id, event.target.value)}
              onFocus={(event) => event.target.select()}
              onBlur={() => stopTyping(blueprint.id)}
              aria-label={`Quantidade de ${blueprint.preview.label}`}
            />
            <button type="button" disabled={locked || (roster[blueprint.id] ?? 0) >= MAX_PER_ROBOT || total >= MAX_IN_ARENA} aria-label={`Colocar mais um ${blueprint.preview.label}`} onClick={() => step(blueprint.id, 1)}>
              +
            </button>
            </span>
          </li>
        ))}
      </ul>
      {locked && <p className="roster-note">Para mudar os participantes no meio da luta, clique em “Nova batalha”.</p>}
      {notice && (
        <p className="crowd-warning" role="status">
          {notice}
        </p>
      )}
      {total >= CROWD_WARNING_FROM && (
        <p className="crowd-warning" role="status">
          Com {total} robôs a batalha pode ficar lenta, principalmente com robôs da Oficina.
        </p>
      )}
      <button type="button" className="button blue wide" onClick={onNewBattle} title="Sorteia uma nova seed e novas posições iniciais">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
        </svg>
        Nova batalha
      </button>
    </div>
  );
}
