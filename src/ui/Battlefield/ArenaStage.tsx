import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { SimulationState } from '../../engine/Simulation';

interface ArenaStageProps {
  readonly state: SimulationState;
  /** Small text shown in the corner while the arena is in full screen, where the rest of the page is hidden. */
  readonly hud: string;
  /**
   * What a click on the arena does: starts a battle that has not begun, pauses a running one,
   * continues a paused one and, at the end, plays the battle again.
   */
  readonly onPrimary: () => void;
  /** Who won, shown over the arena at the end (it is the only result visible in full screen). */
  readonly outcome?: string;
  readonly children: ReactNode;
}

type CenterIcon = 'play' | 'replay';

const CENTER_ICON: Partial<Record<SimulationState, { icon: CenterIcon }>> = {
  idle: { icon: 'play' },
  paused: { icon: 'play' },
  finished: { icon: 'replay' },
};

const SURFACE_LABELS: Record<SimulationState, string> = {
  idle: 'Começar a batalha',
  running: 'Pausar a batalha',
  paused: 'Continuar a batalha',
  finished: 'Repetir a batalha',
};

/** The words under the big icon, so nobody has to guess what a click on the arena does. */
const CENTER_LABELS: Partial<Record<SimulationState, string>> = {
  idle: 'Iniciar batalha',
  paused: 'Continuar',
  finished: 'Repetir batalha',
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor" />
    </svg>
  );
}

function ReplayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12a8 8 0 1 0 2.6-5.9" />
      <path d="M4 4.5v4.6h4.6" />
    </svg>
  );
}

function FullscreenIcon({ exit }: { readonly exit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {exit ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
    </svg>
  );
}

/**
 * The arena as the user sees it: the canvas with everything that is played on top of it.
 * Only this block goes to full screen, never the page around it.
 */
export function ArenaStage({ state, hud, onPrimary, outcome, children }: ArenaStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const center = CENTER_ICON[state];

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement !== null && document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = () => {
    // A browser that refuses (or has no full screen, like Safari on iPhone) simply leaves the arena where it is.
    try {
      const request = document.fullscreenElement ? document.exitFullscreen() : stageRef.current?.requestFullscreen?.();
      request?.catch(() => undefined);
    } catch {
      /* nothing to do */
    }
  };

  const pressKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    // Holding the key down must not flip between pause and continue.
    if (!event.repeat) onPrimary();
  };

  return (
    <div ref={stageRef} className={fullscreen ? 'stage stage-fullscreen' : 'stage'}>
      <div className="stage-surface" role="button" tabIndex={0} aria-label={SURFACE_LABELS[state]} onClick={onPrimary} onKeyDown={pressKey}>
        {children}
        {center && (
          <span className={`stage-icon stage-icon-${center.icon}`}>
            {state === 'finished' && outcome && <span className="stage-outcome">{outcome}</span>}
            <span className="stage-icon-disc">{center.icon === 'replay' ? <ReplayIcon /> : <PlayIcon />}</span>
            <span className="stage-icon-label">{CENTER_LABELS[state]}</span>
          </span>
        )}
        {state === 'running' && <span className="stage-hint">Clique na arena para pausar</span>}
      </div>
      {document.fullscreenEnabled !== false && (
      <button
        type="button"
        className="stage-fullscreen-button"
        onClick={toggleFullscreen}
        aria-label={fullscreen ? 'Sair da tela cheia' : 'Arena em tela cheia'}
        title={fullscreen ? 'Sair da tela cheia (Esc)' : 'Arena em tela cheia'}
      >
        <FullscreenIcon exit={fullscreen} />
      </button>
      )}
      {fullscreen && <span className="stage-hud">{hud}</span>}
    </div>
  );
}
