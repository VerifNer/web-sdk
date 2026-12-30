import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSY_ATTEMPTS, NETWORK_ATTEMPTS, nextStep } from '../src/upload.js';

test('a 4xx or 2xx is final', () => {
  assert.deepEqual(nextStep(201, 1), { retry: false });
  assert.deepEqual(nextStep(422, 1), { retry: false });
  assert.deepEqual(nextStep(402, 1), { retry: false });
});

test('a network error or a 500 is retried a few times, quickly', () => {
  const first = nextStep(null, 1);
  assert.ok(first.retry && first.reason === 'network' && first.waitMs === 1000);
  assert.ok(nextStep(500, 2).retry);
  assert.deepEqual(nextStep(500, NETWORK_ATTEMPTS), { retry: false });
});

test('a 503 busy is waited out longer, with jitter around five seconds', () => {
  for (let i = 1; i < BUSY_ATTEMPTS; i++) {
    const s = nextStep(503, i);
    assert.ok(s.retry && s.reason === 'busy' && s.waitMs >= 4000 && s.waitMs <= 6000);
  }
  assert.deepEqual(nextStep(503, BUSY_ATTEMPTS), { retry: false });
});
