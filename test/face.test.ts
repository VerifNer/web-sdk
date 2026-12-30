import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cluster, DetectionMemory, faceProblem, FACE_SCORE, runCascade, unpackCascade, type Detection } from '../src/face.js';
import { GUIDES } from '../src/capture.js';

const cascade = new URL('./fixtures/facefinder', import.meta.url);
const W = 180;
const H = 240;
const oval = GUIDES.selfie;
const face = (r: number, c: number, s: number, q = FACE_SCORE + 10): Detection => [r, c, s, q];

test('one well-placed face is fine; the rest says what to fix', () => {
  const ovalW = W * oval.span;
  assert.equal(faceProblem([face(H / 2, W / 2, ovalW * 0.7)], W, H, oval), null);
  assert.equal(faceProblem([], W, H, oval), 'noFace');
  assert.equal(faceProblem([face(H / 2, W / 2, ovalW * 0.7, FACE_SCORE - 1)], W, H, oval), 'noFace', 'weak hits do not count');
  assert.equal(faceProblem([face(H / 2, W / 2, ovalW * 0.7), face(40, 40, 50)], W, H, oval), 'manyFaces');
  assert.equal(faceProblem([face(H / 2, W / 2, ovalW * 0.3)], W, H, oval), 'faceFar');
  assert.equal(faceProblem([face(H / 2, W / 2, ovalW * 1.2)], W, H, oval), 'faceClose');
  assert.equal(faceProblem([face(H / 2, W / 2 + ovalW * 0.3, ovalW * 0.7)], W, H, oval), 'faceOffCenter');
  assert.equal(faceProblem([face(H / 2 - ovalW, W / 2, ovalW * 0.7)], W, H, oval), 'faceOffCenter');
});

test('clustering merges overlapping hits and sums their scores; memory spans frames', () => {
  const merged = cluster([face(100, 100, 50, 10), face(102, 101, 52, 12), face(30, 30, 20, 5)]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0]![3], 22);
  const m = new DetectionMemory(3);
  m.push([face(1, 1, 1, 1)]);
  m.push([]);
  assert.equal(m.push([face(2, 2, 2, 2)]).length, 2);
  assert.equal(m.push([]).length, 1, 'the oldest frame drops out');
});

test('the shipped cascade unpacks, finds nothing in a blank or noisy frame, and is fast enough', () => {
  const classify = unpackCascade(new Uint8Array(fs.readFileSync(cascade)));
  const params = { shiftfactor: 0.1, minsize: 27, maxsize: 180, scalefactor: 1.1 };
  const blank = new Uint8Array(W * H).fill(128);
  assert.deepEqual(cluster(runCascade(blank, H, W, classify, params)).filter((d) => d[3] >= FACE_SCORE), []);
  let seed = 3;
  const noise = new Uint8Array(W * H).map(() => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
  const t0 = performance.now();
  const hits = cluster(runCascade(noise, H, W, classify, params)).filter((d) => d[3] >= FACE_SCORE);
  const ms = performance.now() - t0;
  assert.deepEqual(hits, []);
  assert.ok(ms < 250, `one frame took ${ms.toFixed(0)} ms`);
});

test('a file that is not a cascade is refused, not misread', () => {
  const html = new TextEncoder().encode('<!doctype html><html><head><title>VerifNer</title></head><body></body></html>'.repeat(4));
  assert.throws(() => unpackCascade(html));
  const real = new Uint8Array(fs.readFileSync(cascade));
  assert.throws(() => unpackCascade(real.subarray(0, real.length - 100)), /truncated/);
});
