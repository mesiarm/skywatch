// Web Push: HTTP API pre prehliadač a odosielanie upozornení.
import { fileURLToPath } from 'node:url';
import webpush from 'web-push';
import { openStore, parseEndpoint, parseSubscription, SubscriptionError } from './subscriptions.js';

const DEFAULT_FILE = fileURLToPath(new URL('../../../data/subscriptions.json', import.meta.url));
const SITE = 'https://skywatch.mesiarm.sk';

async function readJson(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new SubscriptionError('Očakávam JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) throw new SubscriptionError('Požiadavka je príliš veľká.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks));
  } catch {
    throw new SubscriptionError('Neplatný JSON.');
  }
}

export async function createPush(env = process.env) {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
  if (!publicKey || !privateKey) {
    console.log('Web Push je vypnutý (chýbajú VAPID kľúče).');
    return null;
  }
  webpush.setVapidDetails(SITE, publicKey, privateKey);
  const store = await openStore(env.SUBSCRIPTIONS_FILE || DEFAULT_FILE);

  async function send(subscription, content) {
    try {
      await webpush.sendNotification(subscription, JSON.stringify(content), { TTL: 60, urgency: 'high', timeout: 10_000 });
    } catch (error) {
      // 404/410: používateľ odber zrušil, už ho neuchovávame.
      if (error.statusCode !== 404 && error.statusCode !== 410) throw error;
      await store.remove(subscription.endpoint);
    }
  }

  // Vráti true, ak požiadavku obslúžil.
  async function handle(request, response, url) {
    if (request.method === 'GET' && url.pathname === '/api/push/key') {
      response.end(JSON.stringify({ publicKey }));
      return true;
    }
    const action = url.pathname === '/api/push/subscribe' ? 'subscribe'
      : url.pathname === '/api/push/unsubscribe' ? 'unsubscribe' : null;
    if (request.method !== 'POST' || !action) return false;
    try {
      const input = await readJson(request);
      if (action === 'subscribe') {
        const subscription = parseSubscription(input);
        await store.add(subscription);
        send(subscription, { title: '✈ SkyWatch', body: 'Upozornenia sú zapnuté. Ozveme sa, keď nad tebou poletí A380 alebo iné zaujímavé lietadlo.' })
          .catch(error => console.error('Uvítacie upozornenie zlyhalo:', error.message));
      } else {
        await store.remove(parseEndpoint(input?.endpoint));
      }
      response.end(JSON.stringify({ ok: true }));
    } catch (error) {
      response.statusCode = error instanceof SubscriptionError ? 400 : 500;
      if (response.statusCode === 500) console.error('Odber zlyhal:', error.message);
      response.end(JSON.stringify({ error: response.statusCode === 400 ? error.message : 'Odber sa nepodarilo uložiť.' }));
    }
    return true;
  }

  return { handle, send, subscriptions: store.all };
}
