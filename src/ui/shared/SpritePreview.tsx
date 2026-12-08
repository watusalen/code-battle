import { useEffect, useRef } from 'react';
import type { RobotAppearance } from '../../core/RobotSprite';
import { drawRobotSprite } from '../../renderer/SpriteRenderer';

/** Game units shown across the preview: enough for the longest gun. */
const VIEW_UNITS = 76;
const CENTER_OFFSET = -5;

interface SpritePreviewProps {
  readonly appearance: RobotAppearance;
  readonly size?: number;
}

export function SpritePreview({ appearance, size = 56 }: SpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { body, gun } = appearance.sprite;
  const color = appearance.color;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = size * pixelRatio;
    canvas.height = size * pixelRatio;
    const scale = (size * pixelRatio) / VIEW_UNITS;
    context.setTransform(scale, 0, 0, scale, (size * pixelRatio) / 2 + CENTER_OFFSET * scale, (size * pixelRatio) / 2);
    drawRobotSprite(context, { sprite: { body, gun }, color }, 0, 0);
  }, [body, gun, color, size]);

  return <canvas ref={canvasRef} className="sprite-preview" style={{ width: size, height: size }} aria-hidden="true" />;
}
