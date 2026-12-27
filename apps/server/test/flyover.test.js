import test from 'node:test';
import assert from 'node:assert/strict';
import { closestApproach } from '../src/flyover.js';
import { formatMessage } from '../src/notifier.js';

const home = { lat: 49, lon: 18 };
// 0.09° šírky je približne 10 km južne od domu.
const south = { lat: 48.91, lon: 18, gs: 450, alt_baro: 30000 };

test('lietadlo smerujúce k nám preletí blízko', () => {
  const result = closestApproach({ ...south, track: 0 }, home);
  assert.ok(result.distanceKm < 0.1);
  assert.ok(result.inSeconds > 40 && result.inSeconds < 46);
});

test('lietadlo letiace preč ostáva ďaleko', () => {
  assert.ok(closestApproach({ ...south, track: 180 }, home).distanceKm > 9);
});

test('na zemi, bez polohy alebo so starou polohou sa ignoruje', () => {
  assert.equal(closestApproach({ ...south, alt_baro: 'ground' }, home), null);
  assert.equal(closestApproach({ gs: 100 }, home), null);
  assert.equal(closestApproach({ ...south, seen_pos: 60 }, home), null);
});

test('správa obsahuje let, výšku v metroch a vzdialenosť', () => {
  const content = formatMessage({ flight: 'ABC123 ', t: 'A320', alt_baro: 30000 }, { distanceKm: 1.24, inSeconds: 40 });
  assert.equal(content.title, '✈ ABC123 o 40 s');
  assert.equal(content.message, 'A320 · 9140 m · 1.2 km od teba');
});
