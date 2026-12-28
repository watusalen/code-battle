import type { RadarContact } from '../components/Radar';

/** What a robot learns about a bullet that hit it. */
export interface BulletContact {
  /** Who fired it. */
  readonly label: string;
  /** Absolute angle from the robot to where the bullet came from. */
  readonly bearing: number;
  /** The direction in which it was flying. */
  readonly heading: number;
  readonly damage: number;
}

/** What a robot learns when it touches a wall. */
export interface WallContact {
  /** Absolute angle from the robot to the wall: 0, 90, 180 or -90. */
  readonly bearing: number;
}

/** What a robot learns about the enemy its bullet hit. */
export interface TargetContact {
  readonly label: string;
  readonly damage: number;
  /** The health the enemy has left. */
  readonly strength: number;
}

/** Something that happened to a robot. Plain data, so that it can cross to a Web Worker. */
export type RobotEvent =
  | { readonly type: 'scannedRobot'; readonly enemy: RadarContact }
  | { readonly type: 'hitRobot'; readonly enemy: RadarContact }
  | { readonly type: 'hitWall'; readonly wall: WallContact }
  | { readonly type: 'hitByBullet'; readonly bullet: BulletContact }
  | { readonly type: 'bulletHit'; readonly target: TargetContact }
  | { readonly type: 'bulletMissed' }
  | { readonly type: 'robotDeath'; readonly label: string };

/** The same order Robocode uses: when two reactions want the body or the gun, the higher number wins. run() is 0. */
export const EVENT_PRIORITY: Readonly<Record<RobotEvent['type'], number>> = Object.freeze({
  scannedRobot: 10,
  hitRobot: 20,
  hitWall: 30,
  hitByBullet: 40,
  bulletHit: 50,
  bulletMissed: 60,
  robotDeath: 70,
});

/** News that replaces older news of the same kind still waiting for its turn. */
export const LATEST_ONLY: ReadonlySet<RobotEvent['type']> = new Set(['scannedRobot', 'hitRobot', 'hitWall', 'hitByBullet']);
