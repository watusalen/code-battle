import { Simulation } from '../../engine/Simulation';
import { formatSeconds, type BattleSnapshot } from './battleSession';

interface BattleControlsProps {
  readonly snapshot: BattleSnapshot;
  readonly seed: number;
  readonly onSpeed: (speed: number) => void;
}

function Stat({ label, value, title }: { readonly label: string; readonly value: string | number; readonly title?: string }) {
  return (
    <div className="stat-tile" title={title}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

/** Under the arena: four numbers spread evenly, and the speed as one segmented control. */
export function BattleControls({ snapshot, seed, onSpeed }: BattleControlsProps) {
  const { speed, tick, robots } = snapshot;
  const alive = robots.filter((robot) => robot.alive).length;

  return (
    <div className="panel dock">
      <div className="dock-stats">
        <Stat label="Tempo" value={formatSeconds(tick).replace('.', ',')} />
        <Stat label="Turno" value={tick} />
        <Stat label="Vivos" value={`${alive}/${robots.length}`} />
        <Stat label="Seed" value={seed} title="Mesma seed e mesmos robôs: mesmas posições iniciais" />
      </div>
      <div className="dock-speed" role="group" aria-label="Velocidade da simulação">
        <span className="stat-label">Velocidade</span>
        <div className="segmented">
          {Simulation.SPEEDS.map((option) => (
            <button key={option} type="button" className={option === speed ? 'active' : undefined} aria-pressed={option === speed} onClick={() => onSpeed(option)}>
              {String(option).replace('.', ',')}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
