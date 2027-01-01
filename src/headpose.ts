// The head-turn challenge driven by the head itself: the browser tracks the
// face (tracker.ts) and the ring around the oval fills as the person turns,
// so nobody has to race a timer while looking away from the screen. This file
// is the pure part: the turn measured on face landmarks and the challenge that
// follows it. The API still judges: the frames taken here go up with the
// selfie and its `liveness` check reads the pose on each one.

import { MAX_FRAMES } from './liveness.js';

/** The web challenge turns left and right; `up` stays with the native SDKs. */
export type Turn = 'left' | 'right';

export interface Landmark {
  x: number;
  y: number;
}

/**
 * Landmarks of MediaPipe's face mesh: the corners of each eye and the tip of
 * the nose. Eye centres come from the corners, never the irises: the person
 * keeps looking at the screen, so the irises turn back against the head.
 */
export const MESH = { eyeA: [33, 133], eyeB: [362, 263], nose: 1 } as const;

/**
 * The API's own measure (the face sidecar's `pose`): how far the nose sits
 * from the eyes' midpoint, sideways, in inter-ocular distances. Positive
 * towards the image's right, which is the person's left. Landmarks are
 * normalised to the image, so its size turns them back into pixels.
 */
export function turnOf(mesh: ArrayLike<Landmark>, width: number, height: number): number | null {
  const at = (i: number) => {
    const p = mesh[i];
    return p ? { x: p.x * width, y: p.y * height } : null;
  };
  const a1 = at(MESH.eyeA[0]);
  const a2 = at(MESH.eyeA[1]);
  const b1 = at(MESH.eyeB[0]);
  const b2 = at(MESH.eyeB[1]);
  const nose = at(MESH.nose);
  if (!a1 || !a2 || !b1 || !b2 || !nose) return null;
  const ax = (a1.x + a2.x) / 2;
  const ay = (a1.y + a2.y) / 2;
  const bx = (b1.x + b2.x) / 2;
  const by = (b1.y + b2.y) / 2;
  const dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1) return null;
  return (nose.x - (ax + bx) / 2) / dist;
}

/**
 * A direction counts once the turn reaches this far from the starting pose.
 * The API asks 0.15 from the selfie's pose, but its detector (RetinaFace's
 * five points) sees much less of a turn than these landmarks past ten
 * degrees or so: on 54 frames from a phone, the API read 0.15 or more on
 * every frame from 0.28 here, and anything from 0.13 to 0.17 between 0.2 and
 * 0.28. So 0.32, about 18° of turn, which people reached in a couple of
 * seconds with their eyes on the screen.
 */
export const TURN_GOAL = 0.32;
/** The turn has to stay at the goal this long, so a jolt does not count. */
export const HOLD_MS = 300;
/** During the hold, one more frame if the head turns this much further than at the goal: the most turned frame is the one the API needs. */
export const PEAK_STEP = 0.04;
/** The challenge starts from a face turned less than this. */
export const FRONTAL_MAX = 0.12;
/** Readings of a steady frontal face before the start; their median is the starting pose. */
export const SETTLE_READINGS = 5;
/** No steady face this long: the tracker is not getting along with this camera, pace with the timer instead. */
export const SETTLE_GIVE_UP_MS = 8000;
/** After this long on one direction without reaching it, a hint says what to change. */
export const HINT_MS = 4000;
/** Readings without exactly one face before saying so (a blink of the tracker is not worth a message). */
export const FACE_LOST_READINGS = 3;
/** On one direction this long: stop and send what was taken; the API decides. */
export const GIVE_UP_MS = 20000;
/** After the last turn, at most this long to come back to face the screen. */
export const BACK_MS = 1500;

export interface HeadReading {
  /** Faces the tracker found. */
  faces: number;
  /** `turnOf` the only face; null unless there is exactly one. */
  turn: number | null;
}

export type HeadHint = 'face' | 'frontal' | 'more' | 'wrongWay';

export interface HeadState {
  phase: 'settle' | 'turn' | 'back' | 'done';
  /** The direction asked now; null outside `turn`. */
  direction: Turn | null;
  /** How full each direction's side of the ring is, 0..1, in challenge order; a reached one stays at 1. */
  progress: number[];
  /** Take a frame now. */
  capture: boolean;
  hint: HeadHint | null;
  /** `done` without every direction: the tracker never settled (`settle`) or the person never got there (`turn`). */
  gaveUp: 'settle' | 'turn' | null;
}

/**
 * Follows the head through the challenge, one reading at a time. Frames are
 * taken at fixed moments: the starting pose; for each direction half way, the
 * goal, a further turn during the hold and the end of the hold; the return:
 * at most 10 of the API's 12.
 */
export class HeadChallenge {
  private phase: HeadState['phase'] = 'settle';
  private readonly settle: number[] = [];
  private readonly startedAt: number;
  private ref = 0;
  private index = 0;
  private since = 0;
  private fullSince = 0;
  private half = false;
  private full = false;
  private taken = 0;
  private peak = false;
  private lost = 0;
  private frames = 0;
  private gaveUp: HeadState['gaveUp'] = null;
  private readonly progress: number[];

  constructor(
    readonly challenge: Turn[],
    now: number,
  ) {
    this.startedAt = now;
    this.since = now;
    this.progress = challenge.map(() => 0);
  }

  /** The starting pose the turns are measured from, once settled. */
  get reference(): number {
    return this.ref;
  }

  update(now: number, r: HeadReading): HeadState {
    let capture = false;
    let hint: HeadHint | null = null;
    const one = r.faces === 1 && r.turn !== null;
    this.lost = one ? 0 : this.lost + 1;
    // One frame per reading at most, even when it passes half way and the goal at once.
    const take = () => {
      if (!capture && this.frames < MAX_FRAMES) {
        capture = true;
        this.frames++;
      }
    };

    if (this.phase === 'settle') {
      if (one && Math.abs(r.turn!) <= FRONTAL_MAX) this.settle.push(r.turn!);
      else this.settle.length = 0;
      if (this.settle.length >= SETTLE_READINGS) {
        this.ref = [...this.settle].sort((a, b) => a - b)[this.settle.length >> 1]!;
        this.phase = 'turn';
        this.since = now;
        take();
      } else if (now - this.startedAt >= SETTLE_GIVE_UP_MS) {
        this.phase = 'done';
        this.gaveUp = 'settle';
      } else if (this.lost >= FACE_LOST_READINGS) hint = 'face';
      else if (one && Math.abs(r.turn!) > FRONTAL_MAX) hint = 'frontal';
    } else if (this.phase === 'turn') {
      const direction = this.challenge[this.index]!;
      if (one) {
        const d = (direction === 'left' ? 1 : -1) * (r.turn! - this.ref);
        const p = Math.max(0, Math.min(1, d / TURN_GOAL));
        // The ring follows the head both ways until the goal is held.
        this.progress[this.index] = p;
        if (p >= 0.5 && !this.half) {
          this.half = true;
          take();
        }
        if (p >= 1) {
          if (!this.full) {
            this.full = true;
            this.taken = d;
            take();
          } else if (!this.peak && d >= this.taken + PEAK_STEP) {
            this.peak = true;
            take();
          }
          if (!this.fullSince) this.fullSince = now;
          if (now - this.fullSince >= HOLD_MS) {
            take();
            this.next(now);
          }
        } else {
          this.fullSince = 0;
          if (now - this.since >= HINT_MS) hint = d < -TURN_GOAL / 2 ? 'wrongWay' : 'more';
        }
      } else {
        this.fullSince = 0;
        if (this.lost >= FACE_LOST_READINGS) hint = 'face';
      }
      if (this.phase === 'turn' && now - this.since >= GIVE_UP_MS) {
        this.phase = 'done';
        this.gaveUp = 'turn';
      }
    } else if (this.phase === 'back') {
      if ((one && Math.abs(r.turn! - this.ref) < TURN_GOAL / 2) || now - this.since >= BACK_MS) {
        if (one) take();
        this.phase = 'done';
      }
    }

    return {
      phase: this.phase,
      direction: this.phase === 'turn' ? this.challenge[this.index]! : null,
      progress: [...this.progress],
      capture,
      hint: this.phase === 'done' ? null : hint,
      gaveUp: this.gaveUp,
    };
  }

  private next(now: number) {
    this.progress[this.index] = 1;
    this.index++;
    this.since = now;
    this.fullSince = 0;
    this.half = false;
    this.full = false;
    this.peak = false;
    this.phase = this.index >= this.challenge.length ? 'back' : 'turn';
  }
}
