import type { MovementConfig } from '../components/MovementSystem';
import type { WeaponConfig } from '../components/Weapon';

/**
 * The equipment every robot receives. It is defined here, by the application, and not by the robots:
 * in a competition all robots have the same hardware and only the strategy makes the difference.
 */
export const STANDARD_EQUIPMENT: {
  readonly weapon: WeaponConfig;
  readonly movement: MovementConfig;
  readonly radarRange: number;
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
});
