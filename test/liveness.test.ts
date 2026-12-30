import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Burst, DIRECTION_MS, FRAME_MS, LEAD_MS, MAX_FRAMES, pickChallenge, TAIL_MS } from '../src/liveness.js';

test('the challenge is left and right in a random order', () => {
  assert.deepEqual(pickChallenge(() => 0.2), ['left', 'right']);
  assert.deepEqual(pickChallenge(() => 0.9), ['right', 'left']);
});

test('the burst shows each direction in turn, takes a frame every FRAME_MS and ends', () => {
  const b = new Burst(['right', 'left'], 1000);
  assert.deepEqual(b.tick(1000), { direction: null, progress: 0, capture: true, done: false });
  assert.equal(b.tick(1000 + 100).capture, false, 'too soon for another frame');
  const first = b.tick(1000 + LEAD_MS + 10);
  assert.equal(first.direction, 'right');
  assert.ok(first.progress < 0.05);
  const mid = b.tick(1000 + LEAD_MS + DIRECTION_MS / 2);
  assert.equal(mid.direction, 'right');
  assert.ok(Math.abs(mid.progress - 0.5) < 0.01);
  assert.equal(b.tick(1000 + LEAD_MS + DIRECTION_MS + 10).direction, 'left');
  // The last arrow stays through the tail, and frames keep coming.
  const tail = b.tick(1000 + LEAD_MS + 2 * DIRECTION_MS + TAIL_MS / 2);
  assert.equal(tail.direction, 'left');
  assert.equal(tail.done, false);
  const end = b.tick(1000 + LEAD_MS + 2 * DIRECTION_MS + TAIL_MS);
  assert.equal(end.done, true);
  assert.equal(end.direction, null);
  assert.equal(end.capture, false, 'no frame once done');
});

test('frames are capped at what the API accepts', () => {
  const b = new Burst(['left', 'right', 'up'], 0);
  let n = 0;
  for (let t = 0; t < LEAD_MS + 3 * DIRECTION_MS + TAIL_MS; t += FRAME_MS / 2) if (b.tick(t).capture) n++;
  assert.ok(n <= MAX_FRAMES, String(n));
  assert.ok(n >= 9, String(n));
  // Two directions: the whole burst fits in the cap, with frames into the tail.
  const two = new Burst(['left', 'right'], 0);
  let last = 0;
  let m = 0;
  for (let t = 0; t < LEAD_MS + 2 * DIRECTION_MS + TAIL_MS; t += 50) if (two.tick(t).capture) (m++, (last = t));
  assert.equal(m, MAX_FRAMES);
  assert.ok(last > LEAD_MS + 2 * DIRECTION_MS, `last frame at ${last}`);
});
