import { MovementSystem, type MovementConfig } from '../components/MovementSystem';
import { Radar, type RadarContact } from '../components/Radar';
import { Weapon, type WeaponConfig } from '../components/Weapon';
import type { IDamageable } from '../interfaces/IDamageable';
import type { IDetectable } from '../interfaces/IDetectable';
import type { IMovable } from '../interfaces/IMovable';
import type { IShootable } from '../interfaces/IShootable';
import { normalizeAngle, toRadians } from '../utils/math';
import type { Arena } from './Arena';
import type { Bullet } from './Bullet';
import { GameError, InvalidRobotConfigurationError, OutOfTurnError, RobotDestroyedError, RobotNotDeployedError } from './errors';
import { STANDARD_EQUIPMENT } from './GameRules';
import { Position } from './Position';
import { DEFAULT_APPEARANCE, sanitizeAppearance, type RobotAppearance, type RobotSprite } from './RobotSprite';

export interface LoadoutSummary {
  readonly weapon: WeaponConfig;
  readonly movement: MovementConfig;
  readonly radarRange: number;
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
  readonly collided: boolean;
}

const MAX_LABEL_LENGTH = 18;
const MAX_DESCRIPTION_LENGTH = 200;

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
 * and leaves the decision of WHAT to do each turn to the subclasses.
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
  private static readonly AIM_TOLERANCE_DEGREES = 2;
  /** A bullet must be this close to be reported by findIncomingBullet(). */
  public static readonly DODGE_RANGE = 32;
  private static readonly STRAFE_FLIP_TURNS = 90;
  private static readonly ESCAPE_OFFSETS: readonly number[] = Object.freeze([0, 30, -30, 60, -60, 90, -90, 135, -135, 180]);

  // Encapsulated state: only the methods of this class can touch it.
  readonly #id: number;
  readonly #callsign: string | undefined;
  #health: number = Robot.MAX_HEALTH;
  #energy: number = Robot.MAX_ENERGY;
  #status: string = 'Aguardando posicionamento';
  #arena: Arena | null = null;
  #enemies: readonly RadarContact[] = [];
  #incomingBullets: readonly RadarContact[] = [];
  #firedBullets: Bullet[] = [];
  #collided: boolean = false;
  #collidedLastTurn: boolean = false;
  #turnCount: number = 0;
  #strafeDirection: number = 1;
  #takingTurn: boolean = false;
  #authority: object | null = null;
  #identity: RobotIdentity | null = null;

  // Composition: a robot HAS a weapon, a radar and a movement system.
  // The application decides which ones (GameRules); every robot gets the same.
  readonly #weapon: Weapon = new Weapon(STANDARD_EQUIPMENT.weapon);
  readonly #radar: Radar = new Radar(STANDARD_EQUIPMENT.radarRange);
  readonly #movement: MovementSystem = new MovementSystem(STANDARD_EQUIPMENT.movement);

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

  /** The robot's brain: runs once per tick, inside takeTurn(). Every subclass decides differently. */
  protected abstract executeTurn(): void;
  public abstract getName(): string;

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
   * A turn has three fixed steps: start (reset the limits, recharge), sense (look at the arena) and
   * act (run the strategy). In a battle every robot starts, then every robot senses, and only then
   * does anyone act, so nobody gains from being first in the list.
   */
  public takeTurn(authority: object, enemies: readonly IDetectable[], projectiles: readonly IDetectable[]): Bullet[] {
    this.startTurn(authority);
    this.sense(authority, enemies, projectiles);
    return this.act(authority);
  }

  public startTurn(authority: object): void {
    this.#requireTurnRights(authority);
    this.#movement.beginTurn();
    this.#weapon.beginTurn();
    this.#energy = Math.min(Robot.MAX_ENERGY, this.#energy + Robot.ENERGY_REGEN_PER_TICK);
    this.#collidedLastTurn = this.#collided;
    this.#collided = false;
    this.#turnCount++;
  }

  public sense(authority: object, enemies: readonly IDetectable[], projectiles: readonly IDetectable[]): void {
    this.#requireTurnRights(authority);
    this.#enemies = this.#radar.scan(this.getPosition(), enemies);
    this.#incomingBullets = this.#radar.scan(this.getPosition(), projectiles);
  }

  /**
   * Template Method: the frame of the turn is fixed here and only executeTurn() varies.
   * Because the robot can act only while this method is running, a strategy cannot
   * give itself extra turns, extra movement or a free reload.
   */
  public act(authority: object): Bullet[] {
    this.#requireTurnRights(authority);
    this.#takingTurn = true;
    try {
      this.executeTurn();
    } finally {
      this.#takingTurn = false;
    }

    const bullets = this.#firedBullets;
    this.#firedBullets = [];
    return bullets;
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
      collided: this.#collidedLastTurn,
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
    this.#collidedLastTurn = state.collided;
  }

  /** Called by the collision rules when a wall or another robot pushes this one. */
  public resolveCollision(authority: object, correctedPosition: Position): void {
    this.#requireAuthority(authority, 'empurrar');
    this.#forbidDuringTurn('ser empurrado');
    this.#movement.relocate(correctedPosition);
    this.#collided = true;
  }

  // ---------------------------------------------------------------------------
  // Shared actions: inherited by every subclass
  // ---------------------------------------------------------------------------

  public move(distance: number): void {
    this.#ensureOperational('se mover');
    this.#movement.move(distance);
  }

  public turn(degrees: number): void {
    this.#ensureOperational('girar');
    this.#movement.turn(degrees);
  }

  public canFire(power: number): boolean {
    return this.#takingTurn && Weapon.isValidPower(power) && this.#weapon.isReady() && this.#energy >= this.#weapon.energyCost(power);
  }

  public fire(power: number): boolean {
    const cost = this.#weapon.energyCost(power);
    this.#ensureOperational('atirar');
    if (!this.canFire(power)) return false;
    this.#energy -= cost;
    const muzzle = this.getPosition().translate(this.#weapon.getAimAngle(), Robot.RADIUS);
    this.#firedBullets.push(this.#weapon.fire(this.#id, muzzle, power));
    return true;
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
    };
  }

  // ---------------------------------------------------------------------------
  // Toolkit for subclasses: protected, so only robots can use it
  // ---------------------------------------------------------------------------

  protected setStatus(status: string): void {
    this.#status = String(status).slice(0, 60);
  }

  protected getEnemies(): readonly RadarContact[] {
    return this.#enemies;
  }

  protected getNearestEnemy(): RadarContact | undefined {
    return this.#enemies[0];
  }

  protected getWeakestEnemy(): RadarContact | undefined {
    return this.#enemies.reduce<RadarContact | undefined>(
      (weakest, enemy) => (weakest && weakest.strength <= enemy.strength ? weakest : enemy),
      undefined,
    );
  }

  protected getIncomingBullets(): readonly RadarContact[] {
    return this.#incomingBullets;
  }

  protected getTurnCount(): number {
    return this.#turnCount;
  }

  protected getMaxSpeed(): number {
    return this.#movement.getConfig().maxSpeed;
  }

  protected hasCollided(): boolean {
    return this.#collidedLastTurn;
  }

  /** The length of a side of the arena (it is a square, centered on (0, 0)). */
  protected getArenaSize(): number {
    return this.#requireArena('consultar a arena').getSize();
  }

  /** Rotates the turret toward a point. Returns true once the weapon is lined up. */
  protected aimAt(target: Position): boolean {
    return this.aimToward(this.getPosition().angleTo(target)) <= Robot.AIM_TOLERANCE_DEGREES;
  }

  /** Rotates the turret toward an absolute angle and returns how many degrees are still missing. */
  protected aimToward(angle: number): number {
    this.#ensureOperational('mirar');
    return this.#weapon.aimToward(angle);
  }

  /** Leads a moving target: where it will be when a bullet fired now arrives. */
  protected predictPosition(target: RadarContact): Position {
    const ticksToImpact = target.distance / this.#weapon.getConfig().bulletSpeed;
    return target.position.translate(target.heading, target.speed * ticksToImpact);
  }

  /** Turns the body toward an absolute angle, as far as this turn allows. */
  protected turnToward(angle: number): void {
    this.turn(normalizeAngle(angle - this.getHeading()));
  }

  /** Travels in a direction, reversing instead of turning around when that is quicker. */
  protected drive(direction: number, distance: number): void {
    const offset = normalizeAngle(direction - this.getHeading());
    const reverse = Math.abs(offset) > 90;
    this.turn(reverse ? normalizeAngle(offset + 180) : offset);
    this.move(reverse ? -distance : distance);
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

  protected retreatFrom(enemy: RadarContact): void {
    this.drive(this.findOpenHeading(enemy.bearing + 180), this.getMaxSpeed());
  }

  /** Circles around an enemy, changing direction after a collision or every few seconds. */
  protected strafeAround(enemy: RadarContact, speed: number): void {
    if (this.#collidedLastTurn || this.#turnCount % Robot.STRAFE_FLIP_TURNS === 0) {
      this.#strafeDirection = -this.#strafeDirection;
    }
    this.drive(this.findOpenHeading(enemy.bearing + 90 * this.#strafeDirection), speed);
  }

  /** Nearest bullet whose path crosses this robot, if any. */
  protected findIncomingBullet(): RadarContact | undefined {
    return this.#incomingBullets.find(
      (bullet) => bullet.distance <= Robot.DODGE_RANGE && Math.abs(this.#sideOfPath(bullet)) < Robot.RADIUS * 2 && this.#isAhead(bullet),
    );
  }

  /** Sidesteps perpendicular to the bullet's path, toward the side the robot is already on. */
  protected evade(bullet: RadarContact): void {
    const side = this.#sideOfPath(bullet) >= 0 ? 1 : -1;
    this.drive(this.findOpenHeading(bullet.heading + 90 * side), this.getMaxSpeed());
  }

  /** Default behaviour when the radar is empty: head for the center while sweeping the turret. */
  protected searchForEnemies(): void {
    this.setStatus('Procurando inimigos');
    const center = this.#requireArena('procurar').getCenter();
    const position = this.getPosition();
    if (position.distanceTo(center) > Robot.RADIUS * 3) {
      this.drive(position.angleTo(center), this.getMaxSpeed());
    }
    this.aimToward(this.#weapon.getAimAngle() + this.#weapon.getConfig().turnRate);
  }

  // ---------------------------------------------------------------------------
  // Private helpers: invisible even to subclasses
  // ---------------------------------------------------------------------------

  /** Signed lateral distance from the bullet's path (positive = clockwise side). */
  #sideOfPath(bullet: RadarContact): number {
    const radians = toRadians(bullet.heading);
    const position = this.getPosition();
    return Math.cos(radians) * (position.y - bullet.position.y) - Math.sin(radians) * (position.x - bullet.position.x);
  }

  #isAhead(bullet: RadarContact): boolean {
    const radians = toRadians(bullet.heading);
    const position = this.getPosition();
    return Math.cos(radians) * (position.x - bullet.position.x) + Math.sin(radians) * (position.y - bullet.position.y) > 0;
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
    if (!this.isAlive()) throw new RobotDestroyedError(this.getLabel(), 'jogar um turno');
    this.#requireArena('jogar um turno');
    this.#requireAuthority(authority, 'dar um turno');
    this.#forbidDuringTurn('começar outro turno');
  }

  #ensureOperational(action: string): void {
    if (!this.isAlive()) throw new RobotDestroyedError(this.getLabel(), action);
    this.#requireArena(action);
    if (!this.#takingTurn) throw new OutOfTurnError(this.getLabel(), action);
  }

  /** Blocks the lifecycle calls a strategy could abuse from inside its own turn. */
  #forbidDuringTurn(action: string): void {
    if (this.#takingTurn) throw new GameError(`${this.getLabel()} não pode ${action} no meio do próprio turno.`);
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
