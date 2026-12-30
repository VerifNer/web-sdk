import { test } from 'node:test';
import assert from 'node:assert/strict';
import { luminance, textOn } from '../src/color.js';

test('luminance spans black to white', () => {
  assert.equal(luminance('#000000'), 0);
  assert.ok(Math.abs(luminance('#ffffff') - 1) < 1e-9);
});

test('text on a colour is whichever of white and ink contrasts more', () => {
  // Dark accents keep white, VerifNer's blue included.
  for (const c of ['#2e5bff', '#2563eb', '#7c3aed', '#e11d48', '#000000']) assert.equal(textOn(c), '#ffffff', c);
  // Mid tones the 0.55 cut-off gave white at about 2:1 now get ink.
  for (const c of ['#f59e0b', '#f97316', '#16a34a', '#06b6d4', '#84cc16', '#f5a524', '#ffffff']) assert.equal(textOn(c), '#0b0c0e', c);
});
