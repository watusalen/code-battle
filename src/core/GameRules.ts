import type { MovementConfig } from '../components/MovementSystem';
import type { WeaponConfig } from '../components/Weapon';

/** How many times per second the arena is updated at normal speed. Robots never need to know it. */
export const TICKS_PER_SECOND = 30;

/**
 * The equipment every robot receives. It is defined here, by the application, and not by the robots:
 * in a competition all robots have the same hardware and only the strategy makes the difference.
 */
export const STANDARD_EQUIPMENT: {
  readonly weapon: WeaponConfig;
  readonly movement: MovementConfig;
  readonly radarRange: number;
  /** How wide the radar sees, in degrees, centred on where the gun points. */
  readonly radarArc: number;
} = Object.freeze({
  weapon: Object.freeze({
    name: 'Canhão padrão',
    damagePerPower: 2,
    bulletSpeed: 14,
    cooldownTicks: 10,
    energyPerPower: 1.2,
    turnRate: 12,
  }),
  movement: Object.freeze({ maxSpeed: 4.5, maxTurnRate: 10 }),
  radarRange: 600,
  radarArc: 60,
});
