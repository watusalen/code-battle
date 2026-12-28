/** Base class for every rule violation in the game. Catch this to catch them all. */
export class GameError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Thrown when a robot asks its weapon for a power outside the allowed range. */
export class InvalidFirePowerError extends GameError {
  public constructor(power: number, min: number, max: number) {
    super(`Potência de tiro inválida (${power}): deve estar entre ${min} e ${max}.`);
  }
}

/** Thrown when a destroyed robot is asked to act. */
export class RobotDestroyedError extends GameError {
  public constructor(robotLabel: string, action: string) {
    super(`${robotLabel} está destruído e não pode ${action}.`);
  }
}

/** Thrown when a robot acts before a Battle has placed it in an arena. */
export class RobotNotDeployedError extends GameError {
  public constructor(robotLabel: string, action: string) {
    super(`${robotLabel} precisa estar em uma arena para ${action}.`);
  }
}

/** Thrown when something tries to drive a robot at a moment that is not its own. */
export class OutOfTurnError extends GameError {
  public constructor(robotLabel: string, action: string) {
    super(`${robotLabel} só pode ${action} dentro do run() ou de uma reação, como onScannedRobot().`);
  }
}

/** Thrown when a robot or one of its components is built with impossible values. */
export class InvalidRobotConfigurationError extends GameError {}

/** Thrown when a battle or arena cannot be created from the given setup. */
export class InvalidBattleSetupError extends GameError {}
