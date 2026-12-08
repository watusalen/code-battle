import { Robot } from '../core/Robot';
import type { RobotAppearance, SpriteBody, SpriteGun } from '../core/RobotSprite';
import { toRadians } from '../utils/math';

type Context = CanvasRenderingContext2D;

/** Sprites are designed on a 40-unit grid and scaled down to the robot's real radius. */
const DESIGN_RADIUS = 40;
const OUTLINE = '#141625';
const STEEL = '#5c6378';
const STEEL_LIGHT = '#8d95ab';
const TREAD = '#2b2d42';
const WHITE = '#ffffff';

function mix(hex: string, target: number, amount: number): string {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `#${channels.map((value) => Math.round(value + (target - value) * amount).toString(16).padStart(2, '0')).join('')}`;
}

const lighten = (hex: string) => mix(hex, 255, 0.45);
const darken = (hex: string) => mix(hex, 0, 0.35);

function outlined(context: Context, fill: string): void {
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = OUTLINE;
  context.lineWidth = 4;
  context.lineJoin = 'round';
  context.stroke();
}

function box(context: Context, x: number, y: number, width: number, height: number, radius: number, fill: string): void {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  outlined(context, fill);
}

function disc(context: Context, x: number, y: number, radius: number, fill: string, stroke: boolean = true): void {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  if (stroke) outlined(context, fill);
  else {
    context.fillStyle = fill;
    context.fill();
  }
}

function eye(context: Context, x: number, y: number, radius: number): void {
  context.lineWidth = 3;
  disc(context, x, y, radius, WHITE);
  disc(context, x + radius * 0.4, y, radius / 2.2, OUTLINE, false);
}

const BODIES: Record<SpriteBody, (context: Context, color: string) => void> = {
  tank(context, color) {
    for (const y of [-42, 22]) {
      box(context, -40, y, 80, 20, 8, TREAD);
      context.fillStyle = '#4a4e69';
      for (let x = -31; x < 34; x += 11) context.fillRect(x, y + 4, 3, 12);
    }
    box(context, -32, -29, 64, 58, 14, color);
    context.fillStyle = lighten(color);
    context.globalAlpha *= 0.8;
    context.beginPath();
    context.roundRect(-24, -22, 28, 8, 4);
    context.fill();
  },
  bolota(context, color) {
    box(context, -15, -44, 30, 14, 6, TREAD);
    box(context, -15, 30, 30, 14, 6, TREAD);
    disc(context, 0, 0, 35, color);
    context.globalAlpha *= 0.55;
    disc(context, 0, 0, 26, lighten(color), false);
  },
  mecha(context, color) {
    box(context, -46, -16, 12, 9, 3, STEEL);
    box(context, -46, 7, 12, 9, 3, STEEL);
    box(context, -18, -46, 36, 18, 5, darken(color));
    box(context, -18, 28, 36, 18, 5, darken(color));
    context.beginPath();
    for (const [x, y] of [[-34, -18], [-22, -30], [22, -30], [36, -16], [36, 16], [22, 30], [-22, 30], [-34, 18]]) context.lineTo(x, y);
    context.closePath();
    outlined(context, color);
    context.fillStyle = lighten(color);
    context.globalAlpha *= 0.7;
    context.beginPath();
    context.roundRect(-22, -14, 26, 28, 6);
    context.fill();
  },
};

/** Fixed to the body: decoration that matches each gun. */
const BODY_EXTRAS: Partial<Record<SpriteGun, (context: Context, color: string) => void>> = {
  blaster(context) {
    for (const y of [-20, 20]) {
      context.beginPath();
      context.moveTo(30, y - 7);
      context.lineTo(46, y);
      context.lineTo(30, y + 7);
      context.closePath();
      outlined(context, '#ffe066');
    }
  },
  cannon(context, color) {
    context.lineCap = 'round';
    for (const [stroke, width] of [[OUTLINE, 15], [lighten(color), 8]] as const) {
      context.beginPath();
      context.moveTo(30, -34);
      context.quadraticCurveTo(54, 0, 30, 34);
      context.strokeStyle = stroke;
      context.lineWidth = width;
      context.stroke();
    }
  },
};

const GUNS: Record<SpriteGun, (context: Context) => void> = {
  blaster(context) {
    box(context, 8, -8, 32, 16, 4, STEEL);
    box(context, 36, -12, 12, 24, 4, STEEL_LIGHT);
  },
  cannon(context) {
    box(context, 8, -6, 36, 12, 4, STEEL);
    box(context, 40, -8, 8, 16, 3, STEEL_LIGHT);
  },
  rifle(context) {
    box(context, 8, -4, 62, 8, 3, STEEL);
    box(context, 64, -7, 10, 14, 3, STEEL_LIGHT);
    box(context, 16, -15, 20, 8, 4, TREAD);
    disc(context, 36, -11, 3, '#7df9ff', false);
  },
  twin(context) {
    for (const y of [-12, 4]) {
      box(context, 8, y, 36, 8, 3, STEEL);
      box(context, 40, y - 1, 7, 10, 2, STEEL_LIGHT);
    }
  },
};

/** The part that turns with the weapon: where the robot is "looking". */
const HEADS: Record<SpriteBody, (context: Context, color: string) => void> = {
  tank(context, color) {
    disc(context, 0, 0, 19, lighten(color));
    eye(context, 6, -8, 6);
    eye(context, 6, 8, 6);
  },
  bolota(context) {
    disc(context, 2, 0, 18, '#d0f4ff');
    eye(context, 9, 0, 9);
    disc(context, -5, -8, 3, WHITE, false);
  },
  mecha(context) {
    context.beginPath();
    context.roundRect(13, -17, 15, 34, 7);
    context.fillStyle = OUTLINE;
    context.fill();
    disc(context, 20.5, -7, 4, '#7df9ff', false);
    disc(context, 20.5, 7, 4, '#7df9ff', false);
  },
};

function layer(context: Context, angle: number, draw: () => void): void {
  context.save();
  context.rotate(toRadians(angle));
  draw();
  context.restore();
}

/**
 * Draws a robot centred on the current origin, at its real in-game size.
 * The body follows the heading; gun and head follow the aim.
 */
export function drawRobotSprite(context: Context, appearance: RobotAppearance, heading: number, aimAngle: number): void {
  const { sprite, color } = appearance;
  context.save();
  context.scale(Robot.RADIUS / DESIGN_RADIUS, Robot.RADIUS / DESIGN_RADIUS);
  layer(context, heading, () => {
    context.save();
    BODIES[sprite.body](context, color);
    context.restore();
    BODY_EXTRAS[sprite.gun]?.(context, color);
  });
  layer(context, aimAngle, () => {
    GUNS[sprite.gun](context);
    HEADS[sprite.body](context, color);
  });
  context.restore();
}
