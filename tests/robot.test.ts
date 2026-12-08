import { describe, expect, it } from 'vitest';
import { Arena } from '../src/core/Arena';
import { GameError, InvalidFirePowerError, InvalidRobotConfigurationError, OutOfTurnError, RobotDestroyedError, RobotNotDeployedError } from '../src/core/errors';
import { Position } from '../src/core/Position';
import { Robot } from '../src/core/Robot';
import { AggressiveRobot } from '../src/robots/AggressiveRobot';
import { STANDARD_EQUIPMENT } from '../src/core/GameRules';
import { sanitizeAppearance } from '../src/core/RobotSprite';
import { BUILT_IN_ROBOTS } from '../src/robots/RobotCatalog';
import { SniperRobot } from '../src/robots/SniperRobot';
import { AUTHORITY, deployAt, playTurn, ScriptedRobot } from './helpers';

const deployed = <T extends Robot>(robot: T): T => deployAt(robot, 0, 0);

describe('classes and objects', () => {
  it('gives every instance its own identity and state', () => {
    const first = new AggressiveRobot();
    const second = new AggressiveRobot();

    first.receiveDamage(40);

    expect(first.getId()).not.toBe(second.getId());
    expect(first.getHealth()).toBe(60);
    expect(second.getHealth()).toBe(Robot.MAX_HEALTH);
  });

  it('uses the callsign as label when one is given', () => {
    expect(new SniperRobot('Ghost').getLabel()).toBe('Ghost');
    expect(new SniperRobot().getLabel()).toBe('Atirador');
  });
});

describe('inheritance and abstraction', () => {
  it.each(BUILT_IN_ROBOTS)('$className is a Robot with the full contract', ({ create }) => {
    const robot = create();
    expect(robot).toBeInstanceOf(Robot);
    expect(robot.getName()).not.toBe('');
    expect(robot.getStrategy()).not.toBe('');
    expect(robot.getColor()).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('gives every robot the equipment defined by the application (composition)', () => {
    for (const { create } of BUILT_IN_ROBOTS) {
      expect(create().getLoadout()).toEqual(STANDARD_EQUIPMENT);
    }
  });

  it('lets each subclass choose its own looks without trusting what it returns', () => {
    const sprites = BUILT_IN_ROBOTS.map(({ create }) => JSON.stringify(create().getAppearance()));
    expect(new Set(sprites).size).toBe(BUILT_IN_ROBOTS.length);
    expect(sanitizeAppearance({ body: 'dragon', gun: 42 }, 'red')).toEqual({ sprite: { body: 'tank', gun: 'cannon' }, color: '#ffd43b' });
    expect(sanitizeAppearance(null, '#ABCDEF')).toMatchObject({ color: '#ABCDEF' });
  });
});

describe('encapsulation', () => {
  it('never lets health drop below zero and marks the robot destroyed', () => {
    const robot = new AggressiveRobot();
    robot.receiveDamage(250);
    expect(robot.getHealth()).toBe(0);
    expect(robot.isAlive()).toBe(false);
    expect(robot.getStatus()).toBe('Destruído');
  });

  it('rejects negative or invalid damage', () => {
    const robot = new AggressiveRobot();
    expect(() => robot.receiveDamage(-5)).toThrow(GameError);
    expect(() => robot.receiveDamage(Number.NaN)).toThrow(GameError);
    expect(robot.getHealth()).toBe(Robot.MAX_HEALTH);
  });

  it('limits movement to the max speed no matter how often move() is called', () => {
    const { robot } = playTurn((self) => {
      self.move(1000);
      self.move(1000);
    });
    expect(robot.getPosition().x).toBeCloseTo(robot.getLoadout().movement.maxSpeed);
  });

  it('does not let a strategy give itself extra turns or teleport', () => {
    const cheats: Array<(self: ScriptedRobot) => void> = [
      (self) => self.takeTurn(AUTHORITY, [], []),
      (self) => self.resolveCollision(AUTHORITY, new Position(-500, -500)),
      (self) => self.deploy(AUTHORITY, new Arena(), new Position(10, 10), 0),
    ];
    for (const cheat of cheats) expect(() => playTurn(cheat)).toThrow(GameError);
  });

  it('obeys only the authority that deployed it, even outside a turn', () => {
    const robot = deployed(new AggressiveRobot());
    const impostor = {};

    expect(() => robot.takeTurn(impostor, [], [])).toThrow(GameError);
    expect(() => robot.resolveCollision(impostor, new Position(10, 10))).toThrow(GameError);
    expect(() => robot.deploy(impostor, new Arena(), new Position(10, 10), 0)).toThrow(GameError);
    expect(robot.getPosition()).toEqual(new Position(0, 0));
  });

  it('hands out positions and radar contacts that cannot be changed', () => {
    const victim = deployAt(new SniperRobot(), 200, 0);
    const attempts: unknown[] = [];
    const attempt = (change: () => void) => {
      try {
        change();
        attempts.push('changed');
      } catch (error) {
        attempts.push(error);
      }
    };
    const hacker = deployAt(
      new ScriptedRobot((self) => {
        const contact = (self as unknown as { getNearestEnemy(): { position: { x: number }; distance: number } }).getNearestEnemy();
        attempt(() => (contact.position.x = 20));
        attempt(() => (contact.distance = 0));
        attempt(() => ((self.getPosition() as { x: number }).x = 0));
      }),
      0,
      0,
    );
    hacker.takeTurn(AUTHORITY, [victim], []);

    expect(attempts).toHaveLength(3);
    for (const outcome of attempts) expect(outcome).toBeInstanceOf(TypeError);
    expect(victim.getPosition().x).toBe(200);
    expect(hacker.getPosition().x).toBe(0);
  });

  it('keeps the rules of Robot closed to changes', () => {
    const prototype = Robot.prototype as unknown as Record<string, unknown>;
    expect(() => (prototype.receiveDamage = () => undefined)).toThrow(TypeError);
    expect(() => ((Robot as unknown as Record<string, unknown>).MAX_HEALTH = 9999)).toThrow(TypeError);
    expect(() => ((STANDARD_EQUIPMENT.weapon as { damagePerPower: number }).damagePerPower = 99)).toThrow(TypeError);
    expect(Robot.MAX_HEALTH).toBe(100);
  });

  it('reads name and looks once and survives a robot whose cosmetic methods throw', () => {
    class Moody extends ScriptedRobot {
      public calls = 0;
      public override getName(): string {
        if (++this.calls > 1) throw new Error('boom');
        return 'Moody';
      }
      public override getColor(): string {
        throw new Error('no colour today');
      }
    }
    const robot = new Moody(() => undefined);
    const anonymous = Object.assign(Object.create(Moody.prototype) as Moody, {});

    expect(new SniperRobot().getAppearance().color).toBe('#b197fc');
    expect([robot.getLabel(), robot.getLabel()]).toEqual(['Scripted', 'Scripted']);
    expect(robot.getAppearance().color).toBe('#ffd43b');
    expect(robot.calls).toBe(1);
    expect(anonymous).toBeInstanceOf(Robot);
  });

  it('hands out copies of its configuration, not the real thing', () => {
    const robot = new AggressiveRobot();
    (robot.getLoadout().weapon as { damagePerPower: number }).damagePerPower = 999;
    expect(robot.getLoadout().weapon.damagePerPower).not.toBe(999);
  });
});

describe('shooting', () => {
  it('spends energy, creates a bullet and then needs to cool down', () => {
    const observed = { first: false, canFireAgain: true, second: true, energySpent: 0 };
    const { robot, bullets } = playTurn((self) => {
      const before = self.getEnergy();
      observed.first = self.fire(2);
      observed.energySpent = before - self.getEnergy();
      observed.canFireAgain = self.canFire(2);
      observed.second = self.fire(2);
    });

    expect(observed).toMatchObject({ first: true, canFireAgain: false, second: false });
    expect(observed.energySpent).toBeCloseTo(2 * robot.getLoadout().weapon.energyPerPower);
    expect(bullets).toBe(1);
  });

  it('answers canFire() with false, not an exception, for an invalid power', () => {
    let answer = true;
    playTurn((self) => {
      answer = self.canFire(99);
    });
    expect(answer).toBe(false);
  });
});

describe('error handling', () => {
  it('throws InvalidFirePowerError for a power outside the allowed range', () => {
    expect(() => playTurn((self) => self.fire(99))).toThrow(InvalidFirePowerError);
    expect(() => playTurn((self) => self.fire(0))).toThrow(InvalidFirePowerError);
  });

  it('throws RobotDestroyedError when a destroyed robot tries to act', () => {
    const robot = deployed(new SniperRobot());
    robot.receiveDamage(100);
    expect(() => robot.move(5)).toThrow(RobotDestroyedError);
    expect(() => robot.turn(5)).toThrow(RobotDestroyedError);
    expect(() => robot.fire(1)).toThrow(RobotDestroyedError);
    expect(() => robot.takeTurn(AUTHORITY, [], [])).toThrow(RobotDestroyedError);
  });

  it('throws OutOfTurnError when anything but the Battle turn drives the robot', () => {
    const robot = deployed(new AggressiveRobot());
    expect(() => robot.move(5)).toThrow(OutOfTurnError);
    expect(() => robot.turn(5)).toThrow(OutOfTurnError);
    expect(() => robot.fire(1)).toThrow(OutOfTurnError);
    expect(robot.canFire(1)).toBe(false);
  });

  it('throws RobotNotDeployedError when acting outside an arena', () => {
    expect(() => new AggressiveRobot().move(5)).toThrow(RobotNotDeployedError);
    expect(() => new AggressiveRobot().takeTurn(AUTHORITY, [], [])).toThrow(RobotNotDeployedError);
  });

  it('throws InvalidRobotConfigurationError for an empty callsign', () => {
    expect(() => new AggressiveRobot('  ')).toThrow(InvalidRobotConfigurationError);
  });

  it('keeps the robot usable after its strategy throws', () => {
    let shouldFail = true;
    const robot = new ScriptedRobot((self) => {
      if (shouldFail) self.fire(99);
      self.move(1);
    });
    deployAt(robot, 0, 0);

    expect(() => robot.takeTurn(AUTHORITY, [], [])).toThrow(GameError);
    shouldFail = false;
    expect(() => robot.takeTurn(AUTHORITY, [], [])).not.toThrow();
  });
});
