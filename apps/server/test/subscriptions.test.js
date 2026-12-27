import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, parseSubscription } from '../src/subscriptions.js';

const keys = { p256dh: Buffer.alloc(65, 4).toString('base64url'), auth: Buffer.alloc(16, 1).toString('base64url') };
const input = (endpoint, lat = 49.22345, lon = 18.7394) => ({ subscription: { endpoint, keys }, lat, lon });

test('platný odber sa prijme a poloha zaokrúhli', () => {
  assert.equal(parseSubscription(input('https://fcm.googleapis.com/fcm/send/abc')).lat, 49.223);
});

test('cudzie adresy, zlá poloha a zlé kľúče sa odmietnu', () => {
  for (const endpoint of ['http://fcm.googleapis.com/a', 'https://127.0.0.1/a', 'https://fcm.googleapis.com.evil.test/a', 'https://fcm.googleapis.com:8443/a']) {
    assert.throws(() => parseSubscription(input(endpoint)));
  }
  assert.throws(() => parseSubscription(input('https://web.push.apple.com/a', 10, 10)));
  assert.throws(() => parseSubscription({ ...input('https://web.push.apple.com/a'), subscription: { endpoint: 'https://web.push.apple.com/a', keys: {} } }));
});

test('odbery prežijú reštart, dajú sa zmazať a počet oblastí je obmedzený', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'skywatch-'));
  t.after(() => rm(dir, { recursive: true }));
  const file = join(dir, 'subscriptions.json');
  const store = await openStore(file);
  for (let i = 0; i < 10; i++) await store.add({ endpoint: `e${i}`, lat: 47 + i * 0.3, lon: 18 });
  await assert.rejects(store.add({ endpoint: 'far', lat: 50.5, lon: 22 }));
  await store.remove('e0');
  assert.equal((await openStore(file)).all().length, 9);
});
