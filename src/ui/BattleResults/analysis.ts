import type { EndReason, RankingEntry } from '../../core/Battle';

export function accuracyOf(entry: RankingEntry): number {
  return entry.stats.shotsFired === 0 ? 0 : entry.stats.hits / entry.stats.shotsFired;
}

function best(ranking: readonly RankingEntry[], score: (entry: RankingEntry) => number): RankingEntry {
  return ranking.reduce((leader, entry) => (score(entry) > score(leader) ? entry : leader));
}

const percent = (ratio: number) => `${(ratio * 100).toFixed(0)}%`;

/** Explains the outcome using nothing but the recorded statistics. */
export function analyzeBattle(ranking: readonly RankingEntry[], reason: EndReason | null, isDraw: boolean): string[] {
  const winner = isDraw ? null : ranking[0];
  const insights: string[] = [];

  if (winner) {
    const how = reason === 'timeout' ? 'tinha mais vida quando o tempo acabou' : 'foi o último robô de pé';
    insights.push(`${winner.robot.getLabel()} ${how}, com ${Math.ceil(winner.robot.getHealth())} de vida.\nEstratégia: ${winner.robot.getDescription()}`);
  } else {
    insights.push('A batalha terminou em empate: ninguém ficou à frente de todos os outros.');
  }

  const topDamage = best(ranking, (entry) => entry.stats.damageDealt);
  if (topDamage.stats.damageDealt > 0) {
    const note = topDamage === winner ? 'e também venceu' : `mas terminou em ${topDamage.place}º: causar dano não é o mesmo que sobreviver`;
    insights.push(`${topDamage.robot.getLabel()} causou mais dano (${topDamage.stats.damageDealt.toFixed(0)}) ${note}.`);
  }

  const sharpest = best(ranking, accuracyOf);
  if (sharpest.stats.hits > 0) {
    insights.push(
      `${sharpest.robot.getLabel()} teve a melhor pontaria: acertou ${sharpest.stats.hits} de ${sharpest.stats.shotsFired} tiros (${percent(accuracyOf(sharpest))}).`,
    );
  }

  const busiest = best(ranking, (entry) => entry.stats.shotsFired);
  if (busiest !== sharpest && busiest.stats.shotsFired > 0) {
    insights.push(`${busiest.robot.getLabel()} foi quem mais atirou (${busiest.stats.shotsFired} tiros) e acertou ${percent(accuracyOf(busiest))}.`);
  }

  const firstOut = ranking[ranking.length - 1];
  if (!firstOut.robot.isAlive() && firstOut !== winner) {
    insights.push(`${firstOut.robot.getLabel()} foi o primeiro eliminado, depois de sofrer ${firstOut.stats.damageTaken.toFixed(0)} de dano.`);
  }
  return insights;
}

/** First place in the middle, second on its left, third on its right. */
export function podiumOrder(ranking: readonly RankingEntry[]): RankingEntry[] {
  return [ranking[1], ranking[0], ranking[2]].filter((entry): entry is RankingEntry => entry !== undefined);
}
