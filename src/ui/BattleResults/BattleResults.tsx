import { useEffect, useRef } from 'react';
import type { Battle } from '../../core/Battle';
import { formatSeconds } from '../Battlefield/battleSession';
import { formatDecimal } from '../../utils/format';
import { SpritePreview } from '../shared/SpritePreview';
import { accuracyOf, analyzeBattle, podiumOrder } from './analysis';

interface BattleResultsProps {
  readonly battle: Battle;
  /** Hides the dialog so the arena can be seen again. */
  readonly onClose: () => void;
}

export function BattleResults({ battle, onClose }: BattleResultsProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  // A dialog: focus goes into it, and Escape closes it.
  useEffect(() => {
    closeRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const ranking = battle.getRanking();
  const winner = battle.getWinner();
  const insights = analyzeBattle(ranking, battle.getEndReason(), winner === null);

  return (
    <div className="results-overlay" onClick={onClose}>
    <div className="panel results" role="dialog" aria-modal="true" aria-label="Resultado da batalha" onClick={(event) => event.stopPropagation()}>
      <div className="results-head">
        <div className="page-head-title">
          <h2>{winner ? `${winner.getLabel()} venceu!` : 'Empate!'}</h2>
        </div>
        <button ref={closeRef} type="button" className="button primary" onClick={onClose}>
          Fechar
        </button>
      </div>

      <div className="results-body">
        <div className="podium" role="group" aria-label="Pódio">
          {podiumOrder(ranking).map((entry) => (
            <div key={entry.robot.getId()} className="podium-place">
              <SpritePreview appearance={entry.robot.getAppearance()} size={104} />
              <span className="podium-name">{entry.robot.getLabel()}</span>
              <div className={`podium-block podium-${entry.place}`}>{entry.place}</div>
            </div>
          ))}
        </div>
        <div>
          <h3>O que decidiu esta batalha</h3>
          <ul className="insights">
            {insights.map((insight) => (
              <li key={insight} className="bubble">
                {insight}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="table-scroll">
        <table className="results-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Robô</th>
              <th>Vida restante</th>
              <th>Dano causado</th>
              <th>Tiros</th>
              <th>Acertos</th>
              <th>Pontaria</th>
              <th>Eliminações</th>
              <th>Sobreviveu</th>
            </tr>
          </thead>
          <tbody>
            {ranking.map((entry) => (
              <tr key={entry.robot.getId()} className={entry.robot === winner ? 'winner-row' : undefined}>
                <td>{entry.place}</td>
                <td>
                  <span className="dot" style={{ background: entry.robot.getAppearance().color }} /> {entry.robot.getLabel()}
                </td>
                <td>{Math.ceil(entry.robot.getHealth())}</td>
                <td>{formatDecimal(entry.stats.damageDealt, 1)}</td>
                <td>{entry.stats.shotsFired}</td>
                <td>{entry.stats.hits}</td>
                <td>{(accuracyOf(entry) * 100).toFixed(0)}%</td>
                <td>{entry.stats.kills}</td>
                <td>{formatSeconds(entry.survivalTicks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    </div>
  );
}
