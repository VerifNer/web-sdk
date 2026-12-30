import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess, brightness, glare, sharpness, Stability, toGray } from '../src/quality.js';

const W = 64;
const H = 48;

function gray(fn: (x: number, y: number) => number): Uint8Array {
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = Math.max(0, Math.min(255, Math.round(fn(x, y))));
  return g;
}

test('a flat frame has no sharpness; a checkerboard has a lot; a soft gradient is in between', () => {
  const flat = sharpness(gray(() => 128), W, H);
  const checker = sharpness(gray((x, y) => ((x + y) % 2 ? 255 : 0)), W, H);
  const gradient = sharpness(gray((x) => (x / W) * 255), W, H);
  assert.equal(flat, 0);
  assert.ok(checker > 10_000, String(checker));
  assert.ok(gradient < 50 && gradient >= 0, String(gradient));
});

test('glare is the fraction of blown-out pixels', () => {
  const g = gray((x) => (x < W / 4 ? 255 : 100));
  assert.ok(Math.abs(glare(g) - 0.25) < 0.001);
  assert.equal(glare(gray(() => 200)), 0);
});

test('assess names the worst problem, dark first', () => {
  assert.equal(assess(gray(() => 10), W, H).problem, 'dark');
  assert.equal(assess(gray((x) => (x < W / 2 ? 255 : 128)), W, H).problem, 'glare');
  assert.equal(assess(gray(() => 128), W, H).problem, 'blur');
  const sharp = gray((x, y) => ((x + y) % 2 ? 200 : 60));
  const q = assess(sharp, W, H);
  assert.equal(q.problem, null);
  assert.ok(q.brightness > 100);
});

test('toGray weights RGB like luma', () => {
  const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
  const g = toGray(rgba, 4, 1);
  assert.deepEqual([...g], [76, 149, 28, 255]);
  assert.equal(brightness(g), 127);
});

test('stability needs consecutive clean frames', () => {
  const s = new Stability(3);
  const good = { sharpness: 50, glare: 0, brightness: 120, problem: null } as const;
  const bad = { ...good, problem: 'blur' as const };
  assert.equal(s.push(good), false);
  assert.equal(s.push(good), false);
  assert.equal(s.push(bad), false);
  assert.equal(s.push(good), false);
  assert.equal(s.push(good), false);
  assert.equal(s.push(good), true);
});
