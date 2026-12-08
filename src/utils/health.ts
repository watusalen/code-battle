export type HealthTone = 'good' | 'mid' | 'low';

const LOW_RATIO = 0.25;
const MID_RATIO = 0.5;

/** One rule for every place that colours a health bar: red up to a quarter, yellow up to a half. */
export function healthTone(ratio: number): HealthTone {
  if (ratio <= LOW_RATIO) return 'low';
  return ratio <= MID_RATIO ? 'mid' : 'good';
}
