import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boucler } from './mur-tactile.js';

test('boucler ramène la position dans la première série', () => {
  assert.equal(boucler(0, 1000), 0);
  assert.equal(boucler(250, 1000), 250);
  assert.equal(boucler(1000, 1000), 0);
  assert.equal(boucler(1250, 1000), 250);
  assert.equal(boucler(-50, 1000), 950);
});
