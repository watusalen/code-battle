import type { BattleEvent } from '../core/Battle';

interface Tone {
  readonly wave: OscillatorType;
  readonly fromHz: number;
  readonly toHz: number;
  readonly seconds: number;
  readonly volume: number;
  readonly delaySeconds?: number;
}

const MASTER_VOLUME = 0.35;
/** At 8x speed dozens of events land in one frame; more voices than this is just noise. */
const MAX_SOUNDS_PER_FRAME = 5;
const VICTORY_NOTES_HZ = [523, 659, 784, 1047];

/**
 * Synthesises every sound with the Web Audio API, so the game needs no audio files.
 * Like the renderer, it only reacts to events the Battle reported.
 */
export class SoundPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;

  /** Browsers only allow audio after a user gesture: call this from a click handler. */
  public unlock(): void {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = MASTER_VOLUME;
      this.master.connect(this.context.destination);
    }
    void this.context.resume();
  }

  public playEvents(events: readonly BattleEvent[]): void {
    if (!this.context) return;

    // Rare, important sounds first, so a kill is never drowned out by ordinary shots.
    const priority = { finished: 0, destroyed: 1, malfunction: 1, hit: 2, shot: 3 } as const;
    const loudest = [...events].sort((a, b) => priority[a.type] - priority[b.type]).slice(0, MAX_SOUNDS_PER_FRAME);
    for (const event of loudest) {
      if (event.type === 'shot') this.playShot();
      else if (event.type === 'hit') this.playHit();
      else if (event.type === 'destroyed') this.playExplosion();
      else if (event.type === 'finished' && event.winnerId !== null) this.playVictory();
    }
  }

  private playShot(): void {
    this.tone({ wave: 'square', fromHz: 620, toHz: 155, seconds: 0.14, volume: 0.22 });
  }

  private playHit(): void {
    this.noise(0.07, 0.3, 2400);
    this.tone({ wave: 'triangle', fromHz: 320, toHz: 110, seconds: 0.09, volume: 0.3 });
  }

  private playExplosion(): void {
    this.noise(0.7, 0.9, 700);
    this.tone({ wave: 'sawtooth', fromHz: 160, toHz: 30, seconds: 0.6, volume: 0.6 });
  }

  private playVictory(): void {
    VICTORY_NOTES_HZ.forEach((hz, index) => {
      this.tone({ wave: 'triangle', fromHz: hz, toHz: hz, seconds: 0.22, volume: 0.4, delaySeconds: 0.5 + index * 0.13 });
    });
  }

  private tone(tone: Tone): void {
    if (!this.context) return;
    const start = this.context.currentTime + (tone.delaySeconds ?? 0);
    const oscillator = this.context.createOscillator();
    oscillator.type = tone.wave;
    oscillator.frequency.setValueAtTime(tone.fromHz, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, tone.toHz), start + tone.seconds);
    oscillator.connect(this.fadingGain(tone.volume, start, tone.seconds));
    oscillator.start(start);
    oscillator.stop(start + tone.seconds);
  }

  private noise(seconds: number, volume: number, cutoffHz: number): void {
    if (!this.context) return;
    const frames = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let frame = 0; frame < frames; frame++) samples[frame] = Math.random() * 2 - 1;

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    source.connect(filter);
    filter.connect(this.fadingGain(volume, this.context.currentTime, seconds));
    source.start();
  }

  private fadingGain(volume: number, start: number, seconds: number): GainNode {
    const context = this.context as AudioContext;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    gain.connect(this.master as GainNode);
    return gain;
  }
}
