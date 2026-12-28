import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundPlayer } from '../../audio/SoundPlayer';
import type { BattleEvent } from '../../core/Battle';
import { BUILT_IN_ROBOTS, DEFAULT_ROSTER, type RobotBlueprint, type Roster } from '../../robots/RobotCatalog';
import { BattleResults } from '../BattleResults/BattleResults';
import { RobotDetails } from '../RobotDetails/RobotDetails';
import { BattleCanvas } from './BattleCanvas';
import { ArenaStage } from './ArenaStage';
import { BattleControls } from './BattleControls';
import { createSession, describeEvents, formatSeconds, takeSnapshot, type BattleSnapshot } from './battleSession';
import { limitCount, RosterPanel } from './RosterPanel';

const LOG_LIMIT = 80;

function randomSeed(): number {
  return Math.floor(Math.random() * 100000);
}

interface BattleScreenProps {
  readonly visible: boolean;
  /** Robots written in the workshop that compiled successfully. */
  readonly customRobots: readonly RobotBlueprint[];
  /** A robot the workshop asked to try out. Each request is a new object, so asking twice works twice. */
  readonly entrant: { readonly id: string } | null;
}

export function BattleScreen({ visible, customRobots, entrant }: BattleScreenProps) {
  const catalog = useMemo(() => [...BUILT_IN_ROBOTS, ...customRobots], [customRobots]);
  const [roster, setRoster] = useState<Roster>(DEFAULT_ROSTER);
  // A battle is built from a "setup". Saving a robot in the workshop changes the catalog but must not
  // reset a match in progress, so the setup keeps the catalog it was created with until a new battle
  // is requested (or immediately, when the current one has not started yet).
  const [setup, setSetup] = useState(() => ({ catalog, seed: randomSeed() }));
  const session = useMemo(() => createSession(setup.catalog, roster, setup.seed), [setup, roster]);
  const simulation = session.simulation;

  // A battle that was replaced must stop the workers of its robots. Comparing with the previous one
  // (instead of an effect cleanup) keeps the current battle alive through React's development re-runs.
  const previousSimulation = useRef(simulation);
  useEffect(() => {
    if (previousSimulation.current !== simulation) previousSimulation.current?.getBattle().dispose();
    previousSimulation.current = simulation;
  }, [simulation]);

  const [snapshot, setSnapshot] = useState<BattleSnapshot | null>(null);
  const [log, setLog] = useState<readonly string[]>([]);
  const [selectedRobotId, setSelectedRobotId] = useState<number | null>(null);
  const [sound] = useState(() => new SoundPlayer());

  const refresh = useCallback(() => {
    setSnapshot(simulation ? takeSnapshot(simulation) : null);
  }, [simulation]);

  useEffect(() => {
    refresh();
    setLog([]);
    setSelectedRobotId(null);
  }, [refresh]);

  const handleEvents = useCallback(
    (events: readonly BattleEvent[]) => {
      if (!simulation) return;
      const newestFirst = describeEvents(events, simulation.getBattle().getRobots()).reverse();
      if (newestFirst.length > 0) setLog((current) => [...newestFirst, ...current].slice(0, LOG_LIMIT));
    },
    [simulation],
  );

  const state = snapshot?.state ?? 'idle';
  const battle = simulation?.getBattle() ?? null;
  const notStarted = !simulation || simulation.getState() === 'idle';

  useEffect(() => {
    if (notStarted) setSetup((current) => (current.catalog === catalog ? current : { ...current, catalog }));
  }, [catalog, notStarted]);

  // Replaying builds the same battle again and starts it right away (the click that asked for it is the user's go-ahead).
  // The results open over the page when the battle ends; closing them leaves the arena in view.
  const [resultsOpen, setResultsOpen] = useState(false);
  useEffect(() => {
    setResultsOpen(state === 'finished');
  }, [state]);

  const startWhenReady = useRef(false);
  useEffect(() => {
    if (!startWhenReady.current) return;
    // The request is cleared even when the battle could not be built, so it never fires later by surprise.
    startWhenReady.current = false;
    if (!simulation) return;
    sound.unlock();
    simulation.start();
    refresh();
  }, [simulation, sound, refresh]);

  const replay = () => {
    startWhenReady.current = true;
    setSetup((current) => ({ catalog, seed: current.seed }));
  };
  const handledEntrant = useRef<typeof entrant>(null);
  useEffect(() => {
    if (!entrant || handledEntrant.current === entrant) return;
    handledEntrant.current = entrant;
    setRoster((current) => {
      if ((current[entrant.id] ?? 0) > 0) return current;
      const others = catalog.reduce((sum, blueprint) => sum + (current[blueprint.id] ?? 0), 0);
      return { ...current, [entrant.id]: limitCount(1, others).count };
    });
    setSetup({ catalog, seed: randomSeed() });
  }, [entrant, catalog]);

  const newBattle = () => setSetup({ catalog, seed: randomSeed() });

  /** A click on the arena: start, pause, continue or, at the end, replay. */
  const clickArena = () => {
    if (!simulation) return;
    const current = simulation.getState();
    if (current === 'finished') return replay();
    // Browsers only allow sound after a click: this is the click that starts every battle.
    sound.unlock();
    if (current === 'running') simulation.pause();
    else simulation.start();
    refresh();
  };

  const headline = { idle: '', running: 'Em combate!', paused: 'Pausado', finished: 'Fim!' }[state];

  return (
    <>
      <header className="page-head">
        <div className="page-head-title">
          <h1 className="page-title">Batalha</h1>
          {headline && <span className={`sticker sticker-${state}`}>{headline}</span>}
        </div>
        {state === 'finished' && !resultsOpen && (
          <button type="button" className="button primary" onClick={() => setResultsOpen(true)}>
            Ver resultado
          </button>
        )}
      </header>
      <div className="battle-grid">
        <section className="battle-stage">
          {simulation && snapshot ? (
            <ArenaStage
              state={state}
              outcome={battle?.isFinished() ? (battle.getWinner() ? `${battle.getWinner()?.getLabel()} venceu!` : 'Empate!') : undefined}
              hud={`${formatSeconds(snapshot.tick)} · ${snapshot.robots.filter((robot) => robot.alive).length}/${snapshot.robots.length} vivos`}
              onPrimary={clickArena}
            >
              <BattleCanvas
                simulation={simulation}
                sound={sound}
                active={visible}
                selectedRobotId={selectedRobotId}
                onEvents={handleEvents}
                onFrame={refresh}
              />
            </ArenaStage>
          ) : session.error === null ? null : (
            <div className="panel setup-error" role="alert">
              <h3>Não foi possível montar a batalha</h3>
              <code>{session.error}</code>
              <p>Ajuste a quantidade de robôs na lista ao lado.</p>
            </div>
          )}
        </section>

        {/* The two side columns are as tall as the arena; when their content is longer they scroll inside. */}
        <aside className="battle-col battle-col-roster">
          <div className="col-scroll">
            <RosterPanel catalog={setup.catalog} roster={roster} locked={state === 'running' || state === 'paused'} onChange={setRoster} onNewBattle={newBattle} />
          </div>
        </aside>
        <aside className="battle-col battle-col-robots">
          <div className="col-scroll">{snapshot && <RobotDetails robots={snapshot.robots} selectedRobotId={selectedRobotId} onSelect={setSelectedRobotId} />}</div>
        </aside>

        <div className="battle-dock">
          {snapshot && simulation && (
            <BattleControls
              snapshot={snapshot}
              seed={setup.seed}
              onSpeed={(speed) => {
                simulation.setSpeed(speed);
                refresh();
              }}
            />
          )}
        </div>
        <div className="battle-log-box">
          <div className="panel battle-log-panel">
            <h2 className="panel-title">
              Registro da batalha {state === 'running' && <span className="badge">ao vivo</span>}
            </h2>
            {log.length === 0 && <p className="muted">Os tiros, acertos e eliminações aparecem aqui quando a batalha começar.</p>}
            <ol className="battle-log">
              {log.map((line, index) => (
                <li key={`${log.length - index}-${line}`}>{line}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      {battle?.isFinished() && state === 'finished' && resultsOpen && (
        <BattleResults battle={battle} onClose={() => setResultsOpen(false)} />
      )}
    </>
  );
}
