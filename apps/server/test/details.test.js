import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchDetails } from '../src/details.js';

test('spojí majiteľa a trasu, výsledok si zapamätá', async t => {
  const calls = t.mock.method(globalThis, 'fetch', async url => Response.json({ response: url.includes('/aircraft/')
    ? { aircraft: { registered_owner: 'LOT' } }
    : { flightroute: { origin: { iata_code: 'WAW', municipality: 'Warsaw' }, destination: { iata_code: 'VIE', municipality: 'Vienna' } } } }));
  const details = await fetchDetails('48ad83', 'LOT7JH');
  assert.equal(details.owner, 'LOT');
  assert.equal(details.destination.code, 'VIE');
  await fetchDetails('48AD83', 'LOT7JH');
  assert.equal(calls.mock.callCount(), 2);
});

test('neplatný vstup nevolá externé API', async t => {
  const calls = t.mock.method(globalThis, 'fetch');
  assert.equal(await fetchDetails('../x', 'AAA111'), null);
  assert.equal(calls.mock.callCount(), 0);
});
