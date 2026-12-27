import { getAirline } from './airlines.js';
import { createAircraftMap } from './map.js';

const aircraftMap = createAircraftMap();

const form = document.querySelector('#controls');
const area = document.querySelector('#area');
const button = document.querySelector('#refresh');
const status = document.querySelector('#status');
const body = document.querySelector('#aircraft');
const empty = document.querySelector('#empty');
const table = document.querySelector('#table-wrap');
let snapshot;

function render(data) {
  snapshot = data;
  aircraftMap.update(data);
  const aircraft = [...data.aircraft].sort((a, b) => Number(b.t === 'A388') - Number(a.t === 'A388'));
  document.querySelector('#count').textContent = aircraft.length;
  document.querySelector('#interesting').textContent = aircraft.filter(a => a.t === 'A388').length;
  document.querySelector('#updated').textContent = new Date(data.fetchedAt).toLocaleTimeString('sk-SK');
  document.querySelector('#heading').textContent = `Oblasť: ${data.area.name}`;
  body.replaceChildren();
  for (const plane of aircraft) {
    const row = document.createElement('tr');
    const airline = getAirline(plane.flight);
    const special = plane.t === 'A388';
    if (special) row.className = 'highlight';
    const position = typeof plane.lat === 'number' && typeof plane.lon === 'number'
      ? `${plane.lat.toFixed(4)}, ${plane.lon.toFixed(4)}` : 'Poloha nedostupná';
    for (const [index, text] of [plane.flight?.trim() || 'Neznámy let', airline.name, plane.r ?? '—', plane.t ?? '—', position].entries()) {
      const cell = document.createElement('td');
      cell.textContent = text;
      if (index === 1) {
        cell.title = 'Orientačne podľa callsignu';
        const swatch = document.createElement('span');
        swatch.className = 'airline-swatch';
        swatch.style.background = `linear-gradient(135deg, ${airline.color} 55%, ${airline.accent} 55%)`;
        swatch.setAttribute('aria-hidden', 'true');
        cell.prepend(swatch);
      }
      row.append(cell);
    }
    const cell = document.createElement('td');
    const label = document.createElement('span');
    label.className = special ? 'badge' : 'muted';
    label.textContent = special ? 'Airbus A380' : '—';
    cell.append(label);
    row.append(cell);
    body.append(row);
  }
  table.hidden = aircraft.length === 0;
  empty.hidden = aircraft.length > 0;
  empty.textContent = 'V tejto oblasti zdroj práve nehlási žiadne lietadlá. Skús načítanie neskôr alebo vyber inú oblasť.';
}

const REFRESH_MS = 10_000;
let timer;
let latestRequest = 0;

async function load() {
  clearTimeout(timer);
  const request = ++latestRequest;
  button.disabled = true;
  if (!snapshot) status.textContent = 'Načítavam lietadlá…';
  try {
    const response = await fetch(`/api/aircraft?area=${encodeURIComponent(area.value)}`);
    const data = await response.json();
    // Medzitým mohla byť zvolená iná oblasť, staršiu odpoveď zahodíme.
    if (request !== latestRequest) return;
    if (!response.ok) throw new Error(data.error ?? 'Načítanie zlyhalo.');
    render(data);
    status.className = 'status';
    status.textContent = `${data.area.name} · okruh ${data.area.radiusKm} km · live, nové dáta každých 10 sekúnd.`;
  } catch (error) {
    if (request !== latestRequest) return;
    status.className = 'status error';
    status.textContent = `${error.message}${snapshot ? ' Zobrazené zostávajú posledné úspešne načítané údaje.' : ''}`;
  }
  button.disabled = false;
  // V skrytej karte nenačítavame, pokračuje sa po návrate.
  if (!document.hidden) timer = setTimeout(load, REFRESH_MS);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  load();
});
area.addEventListener('change', load);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer);
  else load();
});

load();
