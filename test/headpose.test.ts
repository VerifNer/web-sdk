import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BACK_MS,
  FACE_LOST_READINGS,
  GIVE_UP_MS,
  HeadChallenge,
  HINT_MS,
  HOLD_MS,
  MESH,
  PEAK_STEP,
  SETTLE_GIVE_UP_MS,
  SETTLE_READINGS,
  TURN_GOAL,
  turnOf,
  type HeadReading,
  type HeadState,
} from '../src/headpose.js';

/** A face mesh with only the points turnOf reads: eyes 100 px apart, the nose `shift` px to the image's right. */
function mesh(shift: number, w = 400, h = 400) {
  const pts: { x: number; y: number }[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const set = (i: number, x: number, y: number) => (pts[i] = { x: x / w, y: y / h });
  set(MESH.eyeA[0], 140, 180);
  set(MESH.eyeA[1], 160, 180);
  set(MESH.eyeB[0], 240, 180);
  set(MESH.eyeB[1], 260, 180);
  set(MESH.nose, 200 + shift, 230);
  return pts;
}

test('turnOf is the API measure: nose offset from the eyes, in eye distances, positive to the image right', () => {
  assert.equal(turnOf(mesh(0), 400, 400), 0);
  assert.ok(Math.abs(turnOf(mesh(20), 400, 400)! - 0.2) < 1e-9);
  assert.ok(Math.abs(turnOf(mesh(-15), 400, 400)! + 0.15) < 1e-9);
  // Landmarks are normalised: the same face in a wider image reads the same.
  assert.ok(Math.abs(turnOf(mesh(20, 800, 400), 800, 400)! - 0.2) < 1e-9);
  assert.equal(turnOf([], 400, 400), null);
});

const face = (turn: number): HeadReading => ({ faces: 1, turn });
const none: HeadReading = { faces: 0, turn: null };

/** Feeds readings every `step` ms from `t`; returns the states and the time reached. */
function run(c: HeadChallenge, t: number, readings: HeadReading[], step = 50) {
  const states: HeadState[] = [];
  for (const r of readings) {
    states.push(c.update(t, r));
    t += step;
  }
  return { states, t };
}
const times = (n: number, r: HeadReading) => Array.from({ length: n }, () => r);

test('a person who turns each way, then comes back, finishes with every side full and at most 10 frames', () => {
  const c = new HeadChallenge(['left', 'right'], 0);
  const settle = run(c, 0, times(SETTLE_READINGS, face(0.02)));
  assert.equal(settle.states.at(-1)!.phase, 'turn');
  assert.equal(settle.states.at(-1)!.capture, true, 'the starting pose is taken');
  assert.equal(c.reference, 0.02);
  // Left is towards the image's right: positive turn.
  const half = run(c, settle.t, [face(0.02 + TURN_GOAL * 0.6)]);
  assert.equal(half.states[0]!.direction, 'left');
  assert.ok(Math.abs(half.states[0]!.progress[0]! - 0.6) < 1e-9);
  const left = run(c, half.t, times(HOLD_MS / 50 + 2, face(0.02 + TURN_GOAL + 0.05)));
  const after = left.states.at(-1)!;
  assert.equal(after.direction, 'right');
  assert.deepEqual(after.progress, [1, 0]);
  const right = run(c, left.t, times(HOLD_MS / 50 + 2, face(0.02 - TURN_GOAL - 0.05)));
  assert.equal(right.states.at(-1)!.phase, 'back');
  const back = run(c, right.t, [face(0.03)]);
  assert.equal(back.states[0]!.phase, 'done');
  assert.equal(back.states[0]!.gaveUp, null);
  const frames = [settle, half, left, right, back].flatMap((x) => x.states).filter((s) => s.capture).length;
  // Start, left half + goal + hold end, right goal (past half way in the same reading) + hold end, return.
  assert.equal(frames, 7);
});

test('a head still turning during the hold gives one more frame, the most turned', () => {
  const c = new HeadChallenge(['left'], 0);
  let { t } = run(c, 0, times(SETTLE_READINGS, face(0)));
  const goal = c.update(t, face(TURN_GOAL));
  assert.equal(goal.capture, true);
  assert.equal(c.update((t += 50), face(TURN_GOAL + PEAK_STEP / 2)).capture, false, 'not far enough yet');
  assert.equal(c.update((t += 50), face(TURN_GOAL + PEAK_STEP)).capture, true);
  assert.equal(c.update((t += 50), face(TURN_GOAL + 3 * PEAK_STEP)).capture, false, 'one peak frame per direction');
});

test('the ring follows the head back down until the goal is held', () => {
  const c = new HeadChallenge(['right'], 0);
  const { t } = run(c, 0, times(SETTLE_READINGS, face(0)));
  assert.ok(Math.abs(c.update(t, face(-TURN_GOAL * 0.8)).progress[0]! - 0.8) < 1e-9);
  assert.ok(Math.abs(c.update(t + 50, face(-TURN_GOAL * 0.3)).progress[0]! - 0.3) < 1e-9);
  // A jolt to the goal and straight back does not count.
  c.update(t + 100, face(-TURN_GOAL));
  const s = c.update(t + 150, face(0));
  assert.equal(s.phase, 'turn');
  assert.equal(s.progress[0], 0);
});

test('the start waits for a frontal face and says why', () => {
  const c = new HeadChallenge(['left', 'right'], 0);
  assert.equal(c.update(0, face(0.3)).hint, 'frontal');
  const lost = run(c, 50, times(FACE_LOST_READINGS, none));
  assert.equal(lost.states.at(-1)!.hint, 'face');
  assert.equal(lost.states.at(-1)!.phase, 'settle');
  // An interruption restarts the count.
  run(c, lost.t, [...times(SETTLE_READINGS - 1, face(0)), face(0.4)]);
  assert.equal(c.update(lost.t + 1000, face(0)).phase, 'settle');
});

test('a tracker that never settles gives up, so the flow can pace with the timer', () => {
  const c = new HeadChallenge(['left', 'right'], 0);
  const s = c.update(SETTLE_GIVE_UP_MS, none);
  assert.equal(s.phase, 'done');
  assert.equal(s.gaveUp, 'settle');
});

test('hints after a while: more, the other way, or the face lost', () => {
  const c = new HeadChallenge(['left', 'right'], 0);
  const { t } = run(c, 0, times(SETTLE_READINGS, face(0)));
  assert.equal(c.update(t + 100, face(TURN_GOAL * 0.5)).hint, null, 'too soon for advice');
  assert.equal(c.update(t + HINT_MS, face(TURN_GOAL * 0.5)).hint, 'more');
  assert.equal(c.update(t + HINT_MS + 50, face(-TURN_GOAL)).hint, 'wrongWay');
  const lost = run(c, t + HINT_MS + 100, times(FACE_LOST_READINGS, none));
  assert.equal(lost.states.at(-1)!.hint, 'face');
});

test('after GIVE_UP_MS on one direction the challenge ends and says so', () => {
  const c = new HeadChallenge(['left', 'right'], 0);
  const { t } = run(c, 0, times(SETTLE_READINGS, face(0)));
  const s = c.update(t + GIVE_UP_MS, face(0.05));
  assert.equal(s.phase, 'done');
  assert.equal(s.gaveUp, 'turn');
});

test('the return to the screen ends on time even without a face', () => {
  const c = new HeadChallenge(['left'], 0);
  let { t } = run(c, 0, times(SETTLE_READINGS, face(0)));
  ({ t } = run(c, t, times(HOLD_MS / 50 + 2, face(TURN_GOAL + 0.02))));
  assert.equal(c.update(t, none).phase, 'back');
  const s = c.update(t + BACK_MS, none);
  assert.equal(s.phase, 'done');
  assert.equal(s.capture, false, 'no frame of an empty view');
});
