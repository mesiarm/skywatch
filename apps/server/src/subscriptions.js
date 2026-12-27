// Odbery Web Push: overenie vstupu a uloženie do súboru.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const MAX_SUBSCRIPTIONS = 200;
// Každá bunka mriežky znamená jeden dotaz na zdroj dát za kolo.
const MAX_CELLS = 10;
export const CELL_DEGREES = 0.25;
// Iba známe push služby, aby server neposielal požiadavky na ľubovoľné adresy.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/];
// Slovensko a okolie.
const BOUNDS = { south: 46.5, north: 51, west: 14, east: 23.5 };

export function cellOf({ lat, lon }) {
  return `${Math.floor(lat / CELL_DEGREES)}:${Math.floor(lon / CELL_DEGREES)}`;
}

export class SubscriptionError extends Error {}

export function parseEndpoint(value) {
  if (typeof value !== 'string' || value.length > 1000 || !URL.canParse(value)) throw new SubscriptionError('Neplatný odber.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.port || !PUSH_HOSTS.some(host => host.test(url.hostname))) {
    throw new SubscriptionError('Tento prehliadač používa nepodporovanú službu upozornení.');
  }
  return value;
}

export function parseSubscription(input) {
  const endpoint = parseEndpoint(input?.subscription?.endpoint);
  const { p256dh, auth } = input.subscription.keys ?? {};
  const validKey = (key, bytes) => typeof key === 'string' && key.length < 200 && Buffer.from(key, 'base64url').length === bytes;
  if (!validKey(p256dh, 65) || !validKey(auth, 16)) throw new SubscriptionError('Neplatný odber.');
  const { lat, lon } = input;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new SubscriptionError('Chýba poloha.');
  if (lat < BOUNDS.south || lat > BOUNDS.north || lon < BOUNDS.west || lon > BOUNDS.east) {
    throw new SubscriptionError('Upozornenia zatiaľ fungujú len na Slovensku a v okolí.');
  }
  // Tri desatinné miesta (~100 m) na výpočet stačia.
  const round = value => Math.round(value * 1000) / 1000;
  return { endpoint, keys: { p256dh, auth }, lat: round(lat), lon: round(lon) };
}

export async function openStore(file) {
  const items = new Map();
  try {
    for (const item of JSON.parse(await readFile(file, 'utf8'))) items.set(item.endpoint, item);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  let writing = Promise.resolve();
  const save = () => {
    // Zápisy idú za sebou a cez dočasný súbor, aby sa súbor nepoškodil.
    writing = writing.catch(() => {}).then(async () => {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify([...items.values()]), { mode: 0o600 });
      await rename(`${file}.tmp`, file);
    });
    return writing;
  };
  return {
    all: () => [...items.values()],
    async add(item) {
      const others = [...items.values()].filter(other => other.endpoint !== item.endpoint);
      const cells = new Set(others.map(cellOf));
      if (others.length >= MAX_SUBSCRIPTIONS || (!cells.has(cellOf(item)) && cells.size >= MAX_CELLS)) {
        throw new SubscriptionError('Kapacita odberov je momentálne naplnená.');
      }
      items.set(item.endpoint, item);
      await save();
    },
    async remove(endpoint) {
      if (items.delete(endpoint)) await save();
    },
  };
}
