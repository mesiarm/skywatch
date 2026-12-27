import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAircraft } from '../src/aircraft-source.js';

test('pri 429 použije zálohu a obmedzený zdroj ďalej neskúša', async t => {
  const hosts = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const { hostname } = new URL(url);
    hosts.push(hostname);
    return hostname === 'opendata.adsb.fi'
      ? new Response('', { status: 429, headers: { 'retry-after': '600' } })
      : Response.json({ ac: [{ hex: 'a' }] });
  });
  const area = { lat: 49, lon: 18, radiusKm: 50 };
  assert.equal((await fetchAircraft(area)).length, 1);
  assert.equal((await fetchAircraft(area)).length, 1);
  assert.deepEqual(hosts, ['opendata.adsb.fi', 'api.adsb.lol', 'api.adsb.lol']);
});
