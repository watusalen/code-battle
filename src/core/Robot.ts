import { readableName } from '../utils/className';
import { Behavior, type Action, type Track } from '../components/Behavior';
import { MovementSystem, type MovementConfig } from '../components/MovementSystem';
import { Radar, type RadarContact } from '../components/Radar';
import { Weapon, type WeaponConfig } from '../components/Weapon';
import type { IDamageable } from '../interfaces/IDamageable';
import type { IDetectable } from '../interfaces/IDetectable';
import type { IMovable } from '../interfaces/IMovable';
import type { IShootable } from '../interfaces/IShootable';
import { clamp, normalizeAngle } from '../utils/math';
import type { Arena } from './Arena';
import type { Bullet } from './Bullet';
import { GameError, InvalidRobotConfigurationError, OutOfTurnError, RobotDestroyedError, RobotNotDeployedError } from './errors';
import { STANDARD_EQUIPMENT, TICKS_PER_SECOND } from './GameRules';
import { Position } from './Position';
import { EVENT_PRIORITY, LATEST_ONLY, type BulletContact, type RobotEvent, type TargetContact, type WallContact } from './RobotEvents';
import { DEFAULT_APPEARANCE, sanitizeAppearance, type RobotAppearance, type RobotSprite } from './RobotSprite';

export interface LoadoutSummary {
  readonly weapon: WeaponConfig;
  readonly movement: MovementConfig;
  readonly radarRange: number;
  readonly radarArc: number;
}

/** Everything about a robot that changes during a battle and that its own code may read. */
export interface RobotState {
  readonly health: number;
  readonly energy: number;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly aimAngle: number;
  readonly weaponCooldown: number;
}

/** The smallest things a robot does, each one at most as far as a single tick allows. */
export type RobotCommand =
  | { readonly type: 'move' | 'turn' | 'gun' | 'fire'; readonly value: number }
  | { readonly type: 'status'; readonly text: string };

const MAX_LABEL_LENGTH = 18;
const MAX_DESCRIPTION_LENGTH = 200;
const MAX_STATUS_LENGTH = 60;
/** Asking for more than this at once is always a loop that never ends. */
export const MAX_ACTIONS_AT_ONCE = 100;
/** Angles and distances smaller than this are leftovers of the arithmetic. */
const NEGLIGIBLE = 1e-6;

/** Kept outside the class so that no robot can reach it and forge an id. */
let nextRobotId = 1;

interface RobotIdentity {
  readonly label: string;
  readonly description: string;
  readonly appearance: RobotAppearance;
}

/** Runs a cosmetic hook of a robot. Looks never decide a battle, so a broken hook just gets the default. */
function cosmetic<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

/**
 * The abstract base of every robot.
 * It implements everything robots have in common (health, energy, moving, shooting, taking damage)
 * and leaves the behaviour to the subclasses, as in Robocode: run() is what the robot normally does,
 * and the on...() methods are how it reacts to what happens. The actions they ask for unfold over
 * time (see Behavior), so a strategy never has to think about the ticks of the engine.
 *
 * State lives in `#private` fields: unlike the `private` keyword, which TypeScript only checks at
 * compile time, these are enforced by JavaScript itself, so not even code written in the in-game
 * editor can reach them.
 */
export abstract class Robot implements IDamageable, IMovable, IShootable, IDetectable {
  public static readonly MAX_HEALTH = 100;
  public static readonly MAX_ENERGY = 100;
  public static readonly RADIUS = 18;
  public static readonly ENERGY_REGEN_PER_TICK = 0.12;
  private static readonly STRAFE_FLIP_TICKS = 90;
  private static readonly ESCAPE_OFFSETS: readonly number[] = Object.freeze([0, 30, -30, 60, -60, 90, -90, 135, -135, 180]);

  // Encapsulated state: only the methods of this class can touch it.
  readonly #id: number;
  readonly #callsign: string | undefined;
  #health: number = Robot.MAX_HEALTH;
  #energy: number = Robot.MAX_ENERGY;
  #status: string = 'Aguardando posicionamento';
  #arena: Arena | null = null;
  #firedBullets: Bullet[] = [];
  /** What happened since the last tick, and what is waiting for a reaction of the same kind to finish. */
  #events: RobotEvent[] = [];
  #waiting: RobotEvent[] = [];
  #tickCount: number = 0;
  #actionsAsked: number = 0;
  #lastStrafeFlip: number = 0;
  #strafeDirection: number = 1;
  #takingTurn: boolean = false;
  #authority: object | null = null;
  #identity: RobotIdentity | null = null;

  // Composition: a robot HAS a weapon, a radar, a movement system and a behaviour in progress.
  // The application decides which ones (GameRules); every robot gets the same.
  readonly #weapon: Weapon = new Weapon(STANDARD_EQUIPMENT.weapon);
  readonly #radar: Radar = new Radar(STANDARD_EQUIPMENT.radarRange, STANDARD_EQUIPMENT.radarArc);
  readonly #movement: MovementSystem = new MovementSystem(STANDARD_EQUIPMENT.movement);
  readonly #behavior: Behavior = new Behavior();

  public constructor(callsign?: string) {
    if (callsign !== undefined && callsign.trim() === '') {
      throw new InvalidRobotConfigurationError('O apelido do robô não pode ser vazio.');
    }
    this.#id = nextRobotId++;
    this.#callsign = callsign;
  }

  // ---------------------------------------------------------------------------
  // The contract every robot must fulfil
  // ---------------------------------------------------------------------------

  /** What the robot does when nothing else is going on. When its actions are finished it starts over, by itself. */
  public abstract run(): void;

  /** The name shown in the arena: the name of the class, unless the robot chooses another. */
  public getName(): string {
    return readableName(this.constructor.name);
  }

  // Reactions: optional overrides, called when something happens. By default a robot ignores everything.

  /** An enemy is in front of the radar, which looks where the gun points. */
  public onScannedRobot(_enemy: RadarContact): void {}
  public onHitByBullet(_bullet: BulletContact): void {}
  public onHitWall(_wall: WallContact): void {}
  public onHitRobot(_enemy: RadarContact): void {}
  /** A bullet of this robot hit somebody. */
  public onBulletHit(_target: TargetContact): void {}
  public onBulletMissed(): void {}
  public onRobotDeath(_label: string): void {}

  /** Optional overrides: looks and description. They never affect the simulation. */
  public getColor(): string {
    return DEFAULT_APPEARANCE.color;
  }

  public getSprite(): RobotSprite {
    return DEFAULT_APPEARANCE.sprite;
  }

  public getStrategy(): string {
    return 'Estratégia personalizada.';
  }

  // ---------------------------------------------------------------------------
  // Lifecycle: only whoever deployed the robot (its "authority", normally the Battle) may drive it.
  // The authority is just an object the Battle keeps to itself: without it, nothing else can
  // give the robot a turn or move it, not even the robot's own code in a timer.
  // ---------------------------------------------------------------------------

  public deploy(authority: object, arena: Arena, position: Position, heading: number): void {
    this.#forbidDuringTurn('ser posicionado');
    if (this.#authority && this.#authority !== authority) {
      throw new GameError(`${this.getLabel()} já foi posicionado por outra batalha.`);
    }
    this.#identify();
    this.#authority = authority;
    this.#arena = arena;
    this.#movement.placeAt(position, heading);
    this.#weapon.pointAt(heading);
    this.#status = '';
  }

  /**
   * A tick has three fixed steps: start (reset the limits, recharge), sense (look at the arena) and
   * act (go on with the behaviour). In a battle every robot starts, then every robot senses, and only
   * then does anyone act, so nobody gains from being first in the list.
   */
  public takeTurn(authority: object, enemies: readonly IDetectable[]): Bullet[] {
    this.startTurn(authority);
    this.sense(authority, enemies);
    return this.act(authority);
  }

  public startTurn(authority: object): void {
    this.#requireTurnRights(authority);
    this.#movement.beginTurn();
    this.#weapon.beginTurn();
    this.#energy = Math.min(Robot.MAX_ENERGY, this.#energy + Robot.ENERGY_REGEN_PER_TICK);
    this.#tickCount++;
  }

  public sense(authority: object, enemies: readonly IDetectable[]): void {
    this.#requireTurnRights(authority);
    const [enemy] = this.#radar.scan(this.getPosition(), this.#weapon.getAimAngle(), enemies);
    if (enemy) this.notify(authority, { type: 'scannedRobot', enemy });
  }

  /** Tells the robot that something happened. It reacts the next time it acts. */
  public notify(authority: object, event: RobotEvent): void {
    this.#requireAuthority(authority, 'avisar');
    this.#events.push(event);
  }

  /**
   * Template Method: the frame of the tick is fixed here and only the behaviour varies.
   * Because the robot can act only while this method is running, a strategy cannot
   * give itself extra time, extra movement or a free reload.
   */
  public act(authority: object): Bullet[] {
    this.#requireTurnRights(authority);
    const events = this.#events;
    this.#events = [];
    this.#actionsAsked = 0;
    this.#takingTurn = true;
    try {
      this.live(events);
    } finally {
      this.#takingTurn = false;
    }

    const bullets = this.#firedBullets;
    this.#firedBullets = [];
    return bullets;
  }

  /** One moment in the robot's life: react to what happened, then let the body and the gun work. */
  protected live(events: readonly RobotEvent[]): void {
    if (events.some(({ type }) => type === 'hitWall' || type === 'hitRobot')) {
      this.#behavior.interruptMovement();
      this.#flipStrafe();
    }
    this.#react(events);
    if (!this.#behavior.isBusyWith('run')) this.#behavior.write('run', 0, () => this.run());
    this.#behavior.advance('body');
    this.#behavior.advance('gun');
  }

  protected getEvents(): readonly RobotEvent[] {
    return this.#events;
  }

  /**
   * A robot whose strategy runs somewhere else (a Web Worker) returns a promise that settles when its
   * decision for this turn has arrived. Ordinary robots decide on the spot and return null.
   */
  public prepareDecision(): Promise<void> | null {
    return null;
  }

  /** True for robots whose strategy runs outside the page: their turns can only be played with tickAsync(). */
  public thinksOffPage(): boolean {
    return false;
  }

  /** Releases whatever the robot holds outside the page's memory. Ordinary robots hold nothing. */
  public dispose(): void {}

  public captureState(): RobotState {
    const { x, y } = this.getPosition();
    return {
      health: this.#health,
      energy: this.#energy,
      x,
      y,
      heading: this.getHeading(),
      aimAngle: this.#weapon.getAimAngle(),
      weaponCooldown: this.#weapon.getCooldownRemaining(),
    };
  }

  /** Overwrites the state with one captured from another copy of this robot. Only the authority can do it. */
  public restore(authority: object, state: RobotState): void {
    this.#requireAuthority(authority, 'restaurar');
    this.#forbidDuringTurn('ser restaurado');
    this.#health = state.health;
    this.#energy = state.energy;
    this.#movement.placeAt(new Position(state.x, state.y), state.heading);
    this.#weapon.restore(state.aimAngle, state.weaponCooldown);
  }

  /** Called by the collision rules when a wall or another robot pushes this one. */
  public resolveCollision(authority: object, correctedPosition: Position): void {
    this.#requireAuthority(authority, 'empurrar');
    this.#forbidDuringTurn('ser empurrado');
    this.#movement.relocate(correctedPosition);
  }

  // ---------------------------------------------------------------------------
  // Shared actions: inherited by every subclass
  // ---------------------------------------------------------------------------

  public ahead(distance: number): void {
    let left = Robot.#numberFor('ahead', distance);
    this.#add('body', {
      moves: true,
      step: () => {
        if (Math.abs(left) < NEGLIGIBLE) return 'skipped';
        left -= this.#moveBy(left);
        return Math.abs(left) < NEGLIGIBLE ? 'done' : 'working';
      },
    });
  }

  public back(distance: number): void {
    this.ahead(-Robot.#numberFor('back', distance));
  }

  public turnRight(degrees: number): void {
    let left = Robot.#numberFor('turnRight', degrees);
    this.#add('body', {
      step: () => {
        if (Math.abs(left) < NEGLIGIBLE) return 'skipped';
        left -= this.#turnBy(left);
        return Math.abs(left) < NEGLIGIBLE ? 'done' : 'working';
      },
    });
  }

  public turnLeft(degrees: number): void {
    this.turnRight(-Robot.#numberFor('turnLeft', degrees));
  }

  /** Turns the body to an absolute angle, the short way round. */
  public turnTo(angle: number): void {
    const target = Robot.#numberFor('turnTo', angle);
    this.#add('body', {
      step: () => {
        const missing = normalizeAngle(target - this.getHeading());
        if (Math.abs(missing) < NEGLIGIBLE) return 'skipped';
        return Math.abs(missing - this.#turnBy(missing)) < NEGLIGIBLE ? 'done' : 'working';
      },
    });
  }

  public turnGunRight(degrees: number): void {
    let left = Robot.#numberFor('turnGunRight', degrees);
    this.#add('gun', {
      step: () => {
        if (Math.abs(left) < NEGLIGIBLE) return 'skipped';
        left -= this.#turnGunBy(left);
        return Math.abs(left) < NEGLIGIBLE ? 'done' : 'working';
      },
    });
  }

  public turnGunLeft(degrees: number): void {
    this.turnGunRight(-Robot.#numberFor('turnGunLeft', degrees));
  }

  /** Turns the gun to an absolute angle, the short way round. */
  public turnGunTo(angle: number): void {
    const target = Robot.#numberFor('turnGunTo', angle);
    this.#addAim(() => target);
  }

  /** Turns the gun to a point, wherever the robot is by then. Accepts a radar contact too. */
  public aimAt(target: Position | RadarContact): void {
    const { x, y } = 'position' in target ? target.position : target;
    const point = new Position(Robot.#numberFor('aimAt', x), Robot.#numberFor('aimAt', y));
    this.#addAim(() => this.getPosition().angleTo(point));
  }

  public canFire(power: number): boolean {
    return this.#takingTurn && Weapon.isValidPower(power) && this.#weapon.isReady() && this.#energy >= this.#weapon.energyCost(power);
  }

  public fire(power: number): void {
    // An impossible power is reported here, at the line of the strategy that asked for it.
    this.#weapon.energyCost(power);
    this.#add('gun', {
      instant: true,
      step: () => {
        if (this.canFire(power)) this.perform({ type: 'fire', value: power });
        return 'skipped';
      },
    });
  }

  public receiveDamage(amount: number): void {
    if (!(amount >= 0)) {
      throw new GameError(`O dano deve ser um número não negativo (recebido: ${amount}).`);
    }
    this.#health = Math.max(0, this.#health - amount);
    if (this.#health === 0) this.#status = 'Destruído';
  }

  public getHealth(): number {
    return this.#health;
  }

  public getEnergy(): number {
    return this.#energy;
  }

  public isAlive(): boolean {
    return this.#health > 0;
  }

  // ---------------------------------------------------------------------------
  // Read-only view for the UI, the renderer and the radar of other robots
  // ---------------------------------------------------------------------------

  public getId(): number {
    return this.#id;
  }

  /** The name shown in the arena: the callsign when one was given, the type name otherwise. */
  public getLabel(): string {
    return this.#callsign ?? this.#identify().label;
  }

  /** Sprite and colour, read once and checked so that a careless robot cannot break the screen. */
  public getAppearance(): RobotAppearance {
    return this.#identify().appearance;
  }

  /** The text of getStrategy(), read once. */
  public getDescription(): string {
    return this.#identify().description;
  }

  public getPosition(): Position {
    return this.#movement.getPosition();
  }

  public getHeading(): number {
    return this.#movement.getHeading();
  }

  public getSpeed(): number {
    return this.#movement.getSpeed();
  }

  public getStrength(): number {
    return this.#health;
  }

  public getAimAngle(): number {
    return this.#weapon.getAimAngle();
  }

  public getStatus(): string {
    return this.#status;
  }

  public getLoadout(): LoadoutSummary {
    return {
      weapon: { ...this.#weapon.getConfig() },
      movement: { ...this.#movement.getConfig() },
      radarRange: this.#radar.getRange(),
      radarArc: this.#radar.getArc(),
    };
  }

  // ---------------------------------------------------------------------------
  // Toolkit for subclasses: protected, so only robots can use it
  // ---------------------------------------------------------------------------

  protected setStatus(status: string): void {
    this.#ask('mudar o texto');
    this.perform({ type: 'status', text: String(status).slice(0, MAX_STATUS_LENGTH) });
  }

  /** Seconds since the battle began. */
  protected getTime(): number {
    return this.#tickCount / TICKS_PER_SECOND;
  }

  /** The length of a side of the arena (it is a square, centered on (0, 0)). */
  protected getArenaSize(): number {
    return this.#requireArena('consultar a arena').getSize();
  }

  /** Leads a moving target: where it will be when a bullet fired now arrives. */
  protected predictPosition(target: RadarContact): Position {
    const secondsToImpact = target.distance / (this.#weapon.getConfig().bulletSpeed * TICKS_PER_SECOND);
    return target.position.translate(target.heading, target.speed * secondsToImpact);
  }

  /** Travels in a direction, turning while it moves and reversing instead of turning around when that is quicker. */
  protected drive(direction: number, distance: number): void {
    const target = Robot.#numberFor('drive', direction);
    let left = Math.abs(Robot.#numberFor('drive', distance));
    let reverse: boolean | null = null;
    this.#add('body', {
      moves: true,
      step: () => {
        if (left < NEGLIGIBLE) return 'skipped';
        const offset = normalizeAngle(target - this.getHeading());
        reverse ??= Math.abs(offset) > 90;
        this.#turnBy(reverse ? normalizeAngle(offset + 180) : offset);
        left -= Math.abs(this.#moveBy(reverse ? -left : left));
        return left < NEGLIGIBLE ? 'done' : 'working';
      },
    });
  }

  /** Picks the direction closest to `preferred` that does not run into a wall. */
  protected findOpenHeading(preferred: number, lookAhead: number = 90): number {
    const arena = this.#requireArena('navegar');
    const position = this.getPosition();
    const open = Robot.ESCAPE_OFFSETS.map((offset) => preferred + offset).find((angle) =>
      arena.contains(position.translate(angle, lookAhead), Robot.RADIUS * 2),
    );
    return normalizeAngle(open ?? position.angleTo(arena.getCenter()));
  }

  protected retreatFrom(enemy: RadarContact, distance: number): void {
    this.drive(this.findOpenHeading(enemy.bearing + 180), distance);
  }

  /** Circles around an enemy, changing direction after a collision or every few seconds. */
  protected strafeAround(enemy: RadarContact, distance: number): void {
    if (this.#tickCount - this.#lastStrafeFlip >= Robot.STRAFE_FLIP_TICKS) this.#flipStrafe();
    this.drive(this.findOpenHeading(enemy.bearing + 90 * this.#strafeDirection), distance);
  }

  /** Leaves the line of fire sideways, so that the next bullet on the same path misses. */
  protected evade(bullet: BulletContact, distance: number): void {
    this.drive(this.findOpenHeading(bullet.heading + 90 * this.#strafeDirection), distance);
  }

  /**
   * Does one small thing, right now, within the limits of the tick. Every action of a strategy ends up
   * here, so a copy of the robot that runs somewhere else only has to write these down.
   */
  protected perform(command: RobotCommand): void {
    this.#ensureOperational('agir');
    switch (command.type) {
      case 'move':
        return this.#movement.move(command.value);
      case 'turn':
        return this.#movement.turn(command.value);
      case 'gun':
        return this.#weapon.turn(command.value);
      case 'fire':
        return this.#shoot(command.value);
      case 'status':
        this.#status = String(command.text).slice(0, MAX_STATUS_LENGTH);
    }
  }

  // ---------------------------------------------------------------------------
  // Private helpers: invisible even to subclasses
  // ---------------------------------------------------------------------------

  static #numberFor(method: string, value: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new GameError(`${method}() precisa de um número (recebeu: ${String(value)}).`);
    }
    return value;
  }

  /** Calls the reaction to each event, unless that same reaction is still in progress: then the news waits. */
  #react(events: readonly RobotEvent[]): void {
    const replaced = new Set(events.map(({ type }) => type).filter((type) => LATEST_ONLY.has(type)));
    const pending = [...this.#waiting.filter(({ type }) => !replaced.has(type)), ...events];
    pending.sort((a, b) => EVENT_PRIORITY[b.type] - EVENT_PRIORITY[a.type]);
    this.#waiting = [];
    for (const event of pending) {
      if (!this.#behavior.isBusyWith(event.type)) {
        this.#behavior.write(event.type, EVENT_PRIORITY[event.type], () => this.#call(event));
      } else if (event.type !== 'scannedRobot') {
        // What the radar saw gets old at once, and it will look again anyway.
        this.#waiting.push(event);
      }
    }
  }

  #call(event: RobotEvent): void {
    switch (event.type) {
      case 'scannedRobot':
        return this.onScannedRobot(event.enemy);
      case 'hitRobot':
        return this.onHitRobot(event.enemy);
      case 'hitWall':
        return this.onHitWall(event.wall);
      case 'hitByBullet':
        return this.onHitByBullet(event.bullet);
      case 'bulletHit':
        return this.onBulletHit(event.target);
      case 'bulletMissed':
        return this.onBulletMissed();
      case 'robotDeath':
        return this.onRobotDeath(event.label);
    }
  }

  #flipStrafe(): void {
    this.#strafeDirection = -this.#strafeDirection;
    this.#lastStrafeFlip = this.#tickCount;
  }

  #ask(action: string): void {
    this.#ensureOperational(action);
    if (++this.#actionsAsked > MAX_ACTIONS_AT_ONCE) {
      throw new GameError(`O robô pediu ações demais de uma vez (o máximo é ${MAX_ACTIONS_AT_ONCE}). O run() já se repete sozinho: não use while (true).`);
    }
  }

  #add(track: Track, action: Action): void {
    this.#ask('agir');
    this.#behavior.add(track, action);
  }

  /** Holding the aim takes the gun's time even when it is already there, so nothing else moves it meanwhile. */
  #addAim(angle: () => number): void {
    this.#add('gun', {
      step: () => {
        const missing = normalizeAngle(angle() - this.#weapon.getAimAngle());
        return Math.abs(missing - this.#turnGunBy(missing)) < NEGLIGIBLE ? 'done' : 'working';
      },
    });
  }

  #moveBy(distance: number): number {
    const { maxSpeed } = this.#movement.getConfig();
    const value = clamp(distance, -maxSpeed, maxSpeed);
    this.perform({ type: 'move', value });
    return value;
  }

  #turnBy(degrees: number): number {
    const { maxTurnRate } = this.#movement.getConfig();
    const value = clamp(degrees, -maxTurnRate, maxTurnRate);
    if (value !== 0) this.perform({ type: 'turn', value });
    return value;
  }

  #turnGunBy(degrees: number): number {
    const { turnRate } = this.#weapon.getConfig();
    const value = clamp(degrees, -turnRate, turnRate);
    if (value !== 0) this.perform({ type: 'gun', value });
    return value;
  }

  #shoot(power: number): void {
    const cost = this.#weapon.energyCost(power);
    if (!this.canFire(power)) return;
    this.#energy -= cost;
    const muzzle = this.getPosition().translate(this.#weapon.getAimAngle(), Robot.RADIUS);
    this.#firedBullets.push(this.#weapon.fire(this.#id, muzzle, power));
  }

  /**
   * Name, looks and description come from methods the subclass writes. They are read a single
   * time and remembered, so the rest of the game never runs a robot's code outside its turn.
   */
  #identify(): RobotIdentity {
    this.#identity ??= {
      label: cosmetic(() => String(this.getName()).trim().slice(0, MAX_LABEL_LENGTH), '') || 'Sem nome',
      description: cosmetic(() => String(this.getStrategy()).slice(0, MAX_DESCRIPTION_LENGTH), ''),
      appearance: cosmetic(() => sanitizeAppearance(this.getSprite(), this.getColor()), DEFAULT_APPEARANCE),
    };
    return this.#identity;
  }

  #requireAuthority(authority: object, action: string): void {
    if (this.#authority !== authority) {
      throw new GameError(`Só a batalha que posicionou ${this.getLabel()} pode ${action}.`);
    }
  }

  #requireTurnRights(authority: object): void {
    if (!this.isAlive()) throw new RobotDestroyedError(this.getLabel(), 'agir');
    this.#requireArena('agir');
    this.#requireAuthority(authority, 'fazê-lo agir');
    this.#forbidDuringTurn('agir de novo');
  }

  #ensureOperational(action: string): void {
    if (!this.isAlive()) throw new RobotDestroyedError(this.getLabel(), action);
    this.#requireArena(action);
    if (!this.#takingTurn) throw new OutOfTurnError(this.getLabel(), action);
  }

  /** Blocks the lifecycle calls a strategy could abuse from inside its own turn. */
  #forbidDuringTurn(action: string): void {
    if (this.#takingTurn) throw new GameError(`${this.getLabel()} não pode ${action} no meio da própria ação.`);
  }

  #requireArena(action: string): Arena {
    if (!this.#arena) throw new RobotNotDeployedError(this.getLabel(), action);
    return this.#arena;
  }
}

// The rules are closed: nothing loaded later (a robot written in the editor, for instance)
// can replace a method of Robot for everybody else.
Object.freeze(Robot.prototype);
Object.freeze(Robot);
