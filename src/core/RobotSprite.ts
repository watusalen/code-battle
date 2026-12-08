export const SPRITE_BODIES = ['tank', 'bolota', 'mecha'] as const;
export const SPRITE_GUNS = ['blaster', 'cannon', 'rifle', 'twin'] as const;

export type SpriteBody = (typeof SPRITE_BODIES)[number];
export type SpriteGun = (typeof SPRITE_GUNS)[number];

/** How a robot looks. Purely cosmetic: it changes nothing in the simulation. */
export interface RobotSprite {
  readonly body: SpriteBody;
  readonly gun: SpriteGun;
}

export interface RobotAppearance {
  readonly sprite: RobotSprite;
  readonly color: string;
}

export const DEFAULT_APPEARANCE: RobotAppearance = { sprite: { body: 'tank', gun: 'cannon' }, color: '#ffd43b' };

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Robots are written by students: whatever they return is checked before the renderer trusts it. */
export function sanitizeAppearance(sprite: unknown, color: unknown): RobotAppearance {
  const candidate = (sprite ?? {}) as Partial<Record<keyof RobotSprite, unknown>>;
  const body = SPRITE_BODIES.find((option) => option === candidate.body) ?? DEFAULT_APPEARANCE.sprite.body;
  const gun = SPRITE_GUNS.find((option) => option === candidate.gun) ?? DEFAULT_APPEARANCE.sprite.gun;
  return {
    sprite: { body, gun },
    color: typeof color === 'string' && HEX_COLOR.test(color) ? color : DEFAULT_APPEARANCE.color,
  };
}
