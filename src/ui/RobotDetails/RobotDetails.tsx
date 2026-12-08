import { Robot } from '../../core/Robot';
import { healthTone } from '../../utils/health';
import type { RobotSnapshot } from '../Battlefield/battleSession';
import { SpritePreview } from '../shared/SpritePreview';

interface RobotDetailsProps {
  readonly robots: readonly RobotSnapshot[];
  readonly selectedRobotId: number | null;
  readonly onSelect: (robotId: number | null) => void;
}

/** Green while healthy, yellow when hurt, red when about to fall (the same rule the arena uses). */
function toneClass(health: number): string {
  const tone = healthTone(health / Robot.MAX_HEALTH);
  return tone === 'good' ? '' : tone;
}

export function RobotDetails({ robots, selectedRobotId, onSelect }: RobotDetailsProps) {
  return (
    <div className="panel">
      <h2 className="panel-title">Robôs</h2>
      <ul className="robot-cards">
        {robots.map((robot) => {
          const selected = robot.id === selectedRobotId;
          return (
            <li key={robot.id}>
              <button
                type="button"
                className={`robot-card${selected ? ' selected' : ''}${robot.alive ? '' : ' destroyed'}`}
                aria-pressed={selected}
                onClick={() => onSelect(selected ? null : robot.id)}
                title={`${robot.strategy} (clique para ver o radar)`}
              >
                <SpritePreview appearance={robot.appearance} size={44} />
                <span className="robot-card-head">
                  <span className="robot-name">{robot.label}</span>
                  <span className="robot-hits">
                    {robot.stats.hits}/{robot.stats.shotsFired} acertos
                  </span>
                </span>
                {robot.alive && robot.status !== '' && <span className="robot-status">{robot.status}</span>}
                <span className="robot-meters">
                  <Meter label="Vida" value={robot.health} max={Robot.MAX_HEALTH} tone={toneClass(robot.health)} />
                  <Meter label="Energia" value={robot.energy} max={Robot.MAX_ENERGY} tone="energy" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface MeterProps {
  readonly label: string;
  readonly value: number;
  readonly max: number;
  readonly tone: string;
}

function Meter({ label, value, max, tone }: MeterProps) {
  return (
    <span className="meter-row">
      <span>{label}</span>
      <span className={`meter ${tone}`}>
        <b style={{ width: `${(value / max) * 100}%` }} />
      </span>
      <span className="meter-value">{Math.ceil(value)}</span>
    </span>
  );
}
