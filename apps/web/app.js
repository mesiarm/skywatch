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
  const aircraft = [...data.aircraft].sort((a, b) => Number(b.t === 'A388') - Number(a.t === 'A388'));
  document.querySelector('#count').textContent = aircraft.length;
  document.querySelector('#interesting').textContent = aircraft.filter(a => a.t === 'A388').length;
  document.querySelector('#updated').textContent = new Date(data.fetchedAt).toLocaleTimeString('sk-SK');
  document.querySelector('#heading').textContent = `Oblasť: ${data.area.name}`;
  body.replaceChildren();
  for (const plane of aircraft) {
    const row = document.createElement('tr');
    const special = plane.t === 'A388';
    if (special) row.className = 'highlight';
    const position = typeof plane.lat === 'number' && typeof plane.lon === 'number'
      ? `${plane.lat.toFixed(4)}, ${plane.lon.toFixed(4)}` : 'Poloha nedostupná';
    for (const text of [plane.flight?.trim() || 'Neznámy let', plane.r ?? '—', plane.t ?? '—', position]) {
      const cell = document.createElement('td');
      cell.textContent = text;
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

form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  area.disabled = true;
  button.textContent = 'Načítavam…';
  status.className = 'status';
  status.textContent = 'Spájam sa so zdrojom dát. Pri opakovaní spojenia môže načítanie trvať dlhšie.';
  try {
    const response = await fetch(`/api/aircraft?area=${encodeURIComponent(area.value)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? 'Načítanie zlyhalo.');
    render(data);
    status.textContent = `${data.area.name} · okruh ${data.area.radiusKm} km · dáta načítané. Ďalšie polohy budú dostupné po 30 sekundách.`;
  } catch (error) {
    status.className = 'status error';
    status.textContent = `${error.message}${snapshot ? ' Zobrazené zostávajú posledné úspešne načítané údaje.' : ''}`;
  } finally {
    button.disabled = false;
    area.disabled = false;
    button.textContent = 'Načítať lietadlá';
  }
});
