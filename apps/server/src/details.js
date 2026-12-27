// Doplnkové údaje o lietadle a trase z adsbdb.com, sťahujú sa len po kliknutí.
const API = 'https://api.adsbdb.com/v0';
const TTL_MS = 6 * 60 * 60_000;
const MAX_CACHED = 2000;
// Limit adsbdb je okolo 512 požiadaviek za minútu, držíme sa hlboko pod ním.
const MAX_PER_MINUTE = 60;
const cache = new Map();
let windowStart = 0;
let used = 0;

async function lookup(path) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  if (Date.now() - windowStart > 60_000) [windowStart, used] = [Date.now(), 0];
  if (++used > MAX_PER_MINUTE) throw new Error('Priveľa dopytov na detaily.');
  const response = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(8000) });
  // 404 znamená, že údaj nepoznajú; aj to si zapamätáme.
  if (!response.ok && response.status !== 404) throw new Error(`adsbdb odpovedalo HTTP ${response.status}.`);
  const value = response.ok ? (await response.json()).response : null;
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value);
  cache.set(path, { at: Date.now(), value });
  return value;
}

const airport = item => item && { code: item.iata_code || item.icao_code, city: item.municipality || item.name };

// Vstup ide do URL, preto prijímame len presný tvar.
export async function fetchDetails(hex, callsign) {
  if (!/^[0-9a-f]{6}$/i.test(hex ?? '')) return null;
  const [plane, flight] = await Promise.all([
    lookup(`aircraft/${hex.toUpperCase()}`),
    /^[A-Z0-9]{3,8}$/.test(callsign ?? '') ? lookup(`callsign/${callsign}`) : null,
  ]);
  const route = flight?.flightroute;
  return {
    owner: plane?.aircraft?.registered_owner ?? null,
    origin: airport(route?.origin) ?? null,
    destination: airport(route?.destination) ?? null,
  };
}
