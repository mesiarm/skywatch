import { setTimeout as delay } from 'node:timers/promises';

// adsb.fi dovoľuje 1 požiadavku za sekundu, adsb.lol má nízky denný limit, preto je len záloha.
const SOURCES = [
  { name: 'adsb.fi', url: (lat, lon, nm) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${nm}` },
  { name: 'adsb.lol', url: (lat, lon, nm) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${nm}` },
];
const SPACING_MS = 1100;
const blockedUntil = new Map();
let nextSlot = 0;

// Všetky požiadavky (web aj upozornenia) idú za sebou s odstupom.
async function waitForSlot() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + SPACING_MS;
  if (slot > now) await delay(slot - now);
}

async function request(source, area) {
  await waitForSlot();
  const url = source.url(area.lat, area.lon, Math.ceil(area.radiusKm / 1.852));
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (response.status === 429) {
    // Po vyčerpaní limitu zdroj na chvíľu neskúšame.
    const seconds = Number(response.headers.get('retry-after') ?? response.headers.get('x-ratelimit-reset')) || 60;
    blockedUntil.set(source.name, Date.now() + seconds * 1000);
  }
  if (!response.ok) throw new Error(`${source.name} odpovedalo HTTP ${response.status}.`);
  const data = await response.json();
  const list = data.aircraft ?? data.ac;
  if (!Array.isArray(list)) throw new Error(`${source.name} nevrátilo pole lietadiel.`);
  return list;
}

export async function fetchAircraft(area) {
  let failure = new Error('Všetky zdroje sú dočasne obmedzené.');
  for (const source of SOURCES) {
    if (Date.now() < (blockedUntil.get(source.name) ?? 0)) continue;
    try {
      return await request(source, area);
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}
