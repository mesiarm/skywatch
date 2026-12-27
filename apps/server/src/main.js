import { readFile } from 'node:fs/promises';
import { fetchAircraft } from './aircraft-source.js';
import { createServer } from 'node:http';
import { wait } from './wait.js';
import { monitoringArea } from './config.js';
import { startNotifier } from './notifier.js';
import { createPush } from './push.js';
import { fetchDetails } from './details.js';

const areas = {
  freistadt: { name: 'Freistadt', lat: 48.5119, lon: 14.5045, radiusKm: 50 },
  trencin: { name: 'Trenčín', lat: 48.8945, lon: 18.0444, radiusKm: 50 },
  vienna: { name: 'Viedeň', lat: 48.2082, lon: 16.3738, radiusKm: 50 },
  zilina: { name: 'Žilina', lat: 49.223, lon: 18.7394, radiusKm: 50 },
};
// Pevný zoznam súborov: žiadne ľubovoľné cesty z URL.
const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/map.js': ['map.js', 'text/javascript; charset=utf-8'],
  '/airlines.js': ['airlines.js', 'text/javascript; charset=utf-8'],
  '/push.js': ['push.js', 'text/javascript; charset=utf-8'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml'],
  '/icon.png': ['icon.png', 'image/png'],
  '/leaflet.js': ['../../node_modules/leaflet/dist/leaflet.js', 'text/javascript; charset=utf-8'],
  '/leaflet.css': ['../../node_modules/leaflet/dist/leaflet.css', 'text/css; charset=utf-8'],
};
const push = await createPush();
const snapshots = new Map();
const pending = new Map();

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  console.log(`Prijatý request: ${request.method} ${request.url}`);
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (request.method === 'GET' && Object.hasOwn(assets, url.pathname)) {
    const [file, type] = assets[url.pathname];
    try {
      const body = await readFile(new URL(`../../web/${file}`, import.meta.url));
      response.setHeader('Content-Type', type);
      response.end(body);
    } catch {
      response.statusCode = 500;
      response.end(JSON.stringify({ error: 'Stránku sa nepodarilo načítať.' }));
    }
    return;
  }

  if (push && await push.handle(request, response, url)) return;

  if (request.method === 'GET' && url.pathname === '/api/details') {
    try {
      const details = await fetchDetails(url.searchParams.get('hex'), url.searchParams.get('callsign'));
      if (!details) response.statusCode = 400;
      response.end(JSON.stringify(details ?? { error: 'Neplatné lietadlo.' }));
    } catch (error) {
      console.error('Detail lietadla zlyhal:', error.message);
      response.statusCode = 502;
      response.end(JSON.stringify({ error: 'Detaily sú momentálne nedostupné.' }));
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/aircraft') {
    const key = url.searchParams.get('area') ?? 'current';
    const area = key === 'current' ? monitoringArea : (Object.hasOwn(areas, key) ? areas[key] : null);
    if (!area) {
      response.statusCode = 400;
      response.end(JSON.stringify({ error: 'Neznáma oblasť.' }));
      return;
    }
    try {
      let snapshot = snapshots.get(key);
      if (!snapshot || Date.now() - snapshot.fetchedAt > 9_000) {
        if (!pending.has(key)) {
          pending.set(key, fetchAircraft(area).then(aircraft => {
            const fresh = { area, aircraft, fetchedAt: Date.now() };
            snapshots.set(key, fresh);
            return fresh;
          }).finally(() => pending.delete(key)));
        }
        snapshot = await pending.get(key);
      }
      response.setHeader('Cache-Control', 'no-store');
      // Vek dát počíta server, hodiny v prehliadači sa môžu líšiť.
      response.end(JSON.stringify({ ...snapshot, ageMs: Date.now() - snapshot.fetchedAt }));
    } catch (error) {
      console.error('Načítanie lietadiel pre UI zlyhalo:', error.message);
      response.statusCode = 502;
      response.end(JSON.stringify({ error: 'Zdroj lietadiel je momentálne nedostupný. Skús to znova o chvíľu.' }));
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/health') {
    response.end(JSON.stringify({ status: 'ok', area: monitoringArea }));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/wait') {
    const ms = Number(url.searchParams.get('ms') ?? 3000);

    try {
      const message = await wait(ms);
      response.end(JSON.stringify({ message, waitedMs: ms }));
    } catch (error) {
      response.statusCode = 400;
      response.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/wait-all') {
    const startedAt = performance.now();

    try {
      // Obe volania wait začnú čakať hneď; await počká na oba výsledky.
      const messages = await Promise.all([
        wait(1000),
        wait(2000),
      ]);

      response.end(JSON.stringify({
        messages,
        elapsedMs: Math.round(performance.now() - startedAt),
      }));
    } catch (error) {
      response.statusCode = 500;
      response.end(JSON.stringify({ error: error.message }));
    }
    return;
  }
  response.statusCode = 404;
  response.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(3001, '127.0.0.1', () => {
  startNotifier(push);
  console.log('SkyWatch UI: http://localhost:3001');
  console.log('Čakanie: http://localhost:3001/wait?ms=1000');
});
