import { describe, expect, it } from 'vitest';
import { MovementSystem } from '../src/components/MovementSystem';
import { Radar } from '../src/components/Radar';
import { Weapon, type WeaponConfig } from '../src/components/Weapon';
import { Bullet } from '../src/core/Bullet';
import { GameError, InvalidFirePowerError, InvalidRobotConfigurationError } from '../src/core/errors';
import { TICKS_PER_SECOND } from '../src/core/GameRules';
import { Position } from '../src/core/Position';
import { AggressiveRobot } from '../src/robots/AggressiveRobot';
import { faceOff } from './helpers';

const CONFIG: WeaponConfig = { name: 'Test Gun', damagePerPower: 4, bulletSpeed: 10, cooldownTicks: 3, energyPerPower: 2, turnRate: 10 };
const ORIGIN = new Position(0, 0);

describe('Weapon', () => {
  it('turns fire power into a bullet with matching damage, speed and direction', () => {
    const weapon = new Weapon(CONFIG);
    weapon.pointAt(90);
    const bullet = weapon.fire(7, ORIGIN, 2);
    expect(bullet.getDamage()).toBe(8);
    expect(bullet.getSpeed()).toBe(10 * TICKS_PER_SECOND);
    expect(bullet.getHeading()).toBe(90);
    expect(bullet.getOwnerId()).toBe(7);
  });

  it('cools down for the configured number of turns', () => {
    const weapon = new Weapon(CONFIG);
    weapon.fire(1, ORIGIN, 1);
    expect(weapon.isReady()).toBe(false);
    expect(() => weapon.fire(1, ORIGIN, 1)).toThrow(GameError);
    for (let turn = 0; turn < CONFIG.cooldownTicks; turn++) weapon.beginTurn();
    expect(weapon.isReady()).toBe(true);
  });

  it('rotates at most turnRate degrees per tick', () => {
    const weapon = new Weapon(CONFIG);
    weapon.beginTurn();
    weapon.turn(45);
    weapon.turn(45);
    expect(weapon.getAimAngle()).toBe(10);
  });

  it('validates fire power and configuration', () => {
    const weapon = new Weapon(CONFIG);
    expect(() => weapon.energyCost(3.5)).toThrow(InvalidFirePowerError);
    expect(() => weapon.fire(1, ORIGIN, Number.NaN)).toThrow(InvalidFirePowerError);
    expect(() => new Weapon({ ...CONFIG, damagePerPower: -1 })).toThrow(InvalidRobotConfigurationError);
  });
});

describe('MovementSystem', () => {
  it('moves along the heading and supports reverse', () => {
    const movement = new MovementSystem({ maxSpeed: 5, maxTurnRate: 90 });
    movement.placeAt(new Position(100, 100), 0);
    movement.beginTurn();
    movement.turn(90);
    movement.move(-3);
    expect(movement.getPosition().x).toBeCloseTo(100);
    expect(movement.getPosition().y).toBeCloseTo(97);
  });

  it('reports the distance of the previous tick as a speed per second, the same all through a tick', () => {
    const movement = new MovementSystem({ maxSpeed: 5, maxTurnRate: 90 });
    movement.placeAt(new Position(0, 0), 0);
    movement.beginTurn();
    movement.move(-3);
    expect(movement.getSpeed()).toBe(0);

    movement.beginTurn();
    expect(movement.getSpeed()).toBe(-3 * TICKS_PER_SECOND);
    movement.move(2);
    expect(movement.getSpeed()).toBe(-3 * TICKS_PER_SECOND);
  });

  it('rejects impossible configurations', () => {
    expect(() => new MovementSystem({ maxSpeed: 0, maxTurnRate: 5 })).toThrow(InvalidRobotConfigurationError);
  });
});

describe('Radar', () => {
  it('detects any IDetectable in range and in front of it, nearest first, as read-only snapshots', () => {
    const { robot, dummy } = faceOff(new AggressiveRobot(), 150);
    const bullet = new Bullet(99, new Position(-150, 0), 180, 10, 5);
    const farBullet = new Bullet(99, new Position(350, 0), 180, 10, 5);
    const besideBullet = new Bullet(99, new Position(-200, 100), 180, 10, 5);

    const contacts = new Radar(200, 60).scan(robot.getPosition(), 0, [dummy, bullet, farBullet, besideBullet]);

    expect(contacts.map((contact) => contact.label)).toEqual(['Bala', 'Boneco']);
    expect(contacts[1].distance).toBeCloseTo(150);
    expect(contacts[1].bearing).toBeCloseTo(0);
    expect(contacts[1].strength).toBe(dummy.getHealth());
    expect(contacts[1]).not.toHaveProperty('receiveDamage');
  });

  it('rejects a non-positive range or arc', () => {
    expect(() => new Radar(0, 60)).toThrow(InvalidRobotConfigurationError);
    expect(() => new Radar(200, 0)).toThrow(InvalidRobotConfigurationError);
  });
});
