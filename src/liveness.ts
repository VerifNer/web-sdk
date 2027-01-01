// Active liveness: after the frontal selfie, the person is asked to turn their
// head in a random order while small frames are taken. The phone only paces
// the challenge and collects; the server reads the head pose on each frame
// against the selfie and judges the sequence (the `liveness` check). When the
// browser can track the head, the ring of headpose.ts follows it; this file
// is the challenge and the timer used when it cannot.

/** The person's own directions: `left` is towards their left shoulder. */
export type Direction = 'left' | 'right' | 'up';

/**
 * Without head tracking: how long each direction is shown, and how often a
 * frame is taken. A person needs about a second to read the arrow, come back
 * from the previous turn and turn the other way: with 1.6 s per direction the
 * second turn was reached only as the burst ended, and 2.2 s still left people
 * who turned far, eyes off the screen, behind the arrow.
 */
export const DIRECTION_MS = 3000;
export const FRAME_MS = 600;
/** The API accepts up to 12 frames: (LEAD + 2 × DIRECTION + TAIL) / FRAME is 12. */
export const MAX_FRAMES = 12;
/** A moment before the first instruction, so the first frames are neutral. */
export const LEAD_MS = 400;
/** Frames keep coming this long after the last arrow: the last turn is usually still in progress. */
export const TAIL_MS = 700;

/** A random order of left and right. The head turns the web camera can see; `up` is reserved for the native SDKs. */
export function pickChallenge(random: () => number = Math.random): Direction[] {
  return random() < 0.5 ? ['left', 'right'] : ['right', 'left'];
}

export interface BurstState {
  /** The direction to show now; null before the first and after the last. */
  direction: Direction | null;
  /** 0..1 within the current direction. */
  progress: number;
  /** A frame is due now. */
  capture: boolean;
  done: boolean;
}

/** Paces a challenge from `start`; `tick(now)` says what to show and whether to take a frame. */
export class Burst {
  private lastFrameAt = -Infinity;
  private frames = 0;
  constructor(
    readonly challenge: Direction[],
    private readonly start: number,
  ) {}

  tick(now: number): BurstState {
    const t = now - this.start;
    const shown = LEAD_MS + this.challenge.length * DIRECTION_MS;
    const done = t >= shown + TAIL_MS;
    const i = Math.floor((t - LEAD_MS) / DIRECTION_MS);
    // The last arrow stays up through the tail, so the person holds the turn while the last frames are taken.
    const direction = t < LEAD_MS || done ? null : (this.challenge[Math.min(i, this.challenge.length - 1)] ?? null);
    const progress = done ? 1 : t < LEAD_MS ? 0 : Math.min(1, ((t - LEAD_MS) % DIRECTION_MS) / DIRECTION_MS + (i >= this.challenge.length ? 1 : 0));
    let capture = false;
    if (!done && now - this.lastFrameAt >= FRAME_MS && this.frames < MAX_FRAMES) {
      capture = true;
      this.lastFrameAt = now;
      this.frames++;
    }
    return { direction, progress, capture, done };
  }
}

/** The side of the stage the arrow points to on a mirrored preview: the person's left is on their left. */
export function arrowFor(direction: Direction): '←' | '→' | '↑' {
  return direction === 'left' ? '←' : direction === 'right' ? '→' : '↑';
}
