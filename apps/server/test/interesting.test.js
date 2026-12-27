import test from 'node:test';
import assert from 'node:assert/strict';
import { interestingReason } from '../src/interesting.js';

test('A380, vojenské a núdza sú zaujímavé, bežná prevádzka nie', () => {
  assert.equal(interestingReason({ t: 'A388' }), 'Airbus A380');
  assert.equal(interestingReason({ t: 'C130', dbFlags: 1 }), 'Vojenský stroj');
  assert.equal(interestingReason({ t: 'A320', squawk: '7700' }), 'Núdza (squawk 7700)');
  assert.equal(interestingReason({ t: 'A320', squawk: '1000', dbFlags: 8 }), null);
  assert.equal(interestingReason({}), null);
});
