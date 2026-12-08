import { useEffect, useRef } from 'react';
import type { BattleEvent } from '../../core/Battle';
import type { SoundPlayer } from '../../audio/SoundPlayer';
import type { Simulation } from '../../engine/Simulation';
import { BattlefieldRenderer } from '../../renderer/BattlefieldRenderer';

interface BattleCanvasProps {
  readonly simulation: Simulation;
  readonly sound: SoundPlayer;
  /** False while another tab is showing: the loop stops, which also freezes the battle. */
  readonly active: boolean;
  readonly selectedRobotId: number | null;
  readonly onEvents: (events: readonly BattleEvent[]) => void;
  /** Called a few times per second so the side panels can refresh. */
  readonly onFrame: () => void;
}

const PANEL_REFRESH_MS = 100;

export function BattleCanvas({ simulation, sound, active, selectedRobotId, onEvents, onFrame }: BattleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectedRef = useRef(selectedRobotId);
  selectedRef.current = selectedRobotId;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !active) return;

    const battle = simulation.getBattle();
    const arena = battle.getArena();
    const renderer = new BattlefieldRenderer(context);

    const fitToContainer = () => {
      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * pixelRatio);
      canvas.height = canvas.width;
      // Resizing clears a canvas, so repaint right away instead of waiting for the next frame.
      renderer.render(battle, 0, canvas.width / arena.getSize(), selectedRef.current);
    };
    const resizeObserver = new ResizeObserver(fitToContainer);
    resizeObserver.observe(canvas);
    fitToContainer();

    let frameId = 0;
    let previousTime = performance.now();
    let lastPanelRefresh = 0;
    let lastState = simulation.getState();

    const loop = (time: number) => {
      const elapsedMs = time - previousTime;
      previousTime = time;

      // Ticks may wait for robots that think in a worker, so they run in the background of this frame;
      // whatever they produce is picked up by the following frames.
      simulation.advance(elapsedMs).catch((error: unknown) => console.error('Battle tick failed', error));
      const events = battle.drainEvents();
      if (events.length > 0) {
        renderer.addEvents(events, battle.getRobots());
        sound.playEvents(events);
        onEvents(events);
      }
      // Paused means frozen: particles and effects wait together with the battle.
      const effectsMs = simulation.getState() === 'paused' ? 0 : elapsedMs;
      renderer.render(battle, effectsMs, canvas.width / arena.getSize(), selectedRef.current);

      const stateChanged = simulation.getState() !== lastState;
      lastState = simulation.getState();
      if (stateChanged || (simulation.getState() === 'running' && time - lastPanelRefresh > PANEL_REFRESH_MS)) {
        lastPanelRefresh = time;
        onFrame();
      }
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
    };
  }, [simulation, sound, active, onEvents, onFrame]);

  return (
    <canvas
      ref={canvasRef}
      className="battle-canvas"
      style={{ aspectRatio: '1 / 1' }}
      aria-label="Arena"
    />
  );
}
