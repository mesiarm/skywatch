import { getAirline } from './airlines.js';

export function createAircraftMap() {
  const mapStatus = document.querySelector('#map-status');
  const centerButton = document.querySelector('#map-center');
  const map = L.map('map', { scrollWheelZoom: false }).setView([48.5119, 14.5045], 8);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  const markers = L.layerGroup().addTo(map);
  let circle;
  let currentArea;
  let tileFailed = false;
  let moving = [];

  // Medzi načítaniami polohu odhadujeme z rýchlosti (uzly) a smeru letu.
  function positionNow({ aircraft, ageSeconds, receivedAt }) {
    const seconds = Math.min(60, ageSeconds + (performance.now() - receivedAt) / 1000);
    const km = aircraft.gs * 1.852 / 3600 * seconds;
    const heading = aircraft.track * Math.PI / 180;
    return [
      aircraft.lat + km * Math.cos(heading) / 111.32,
      aircraft.lon + km * Math.sin(heading) / (111.32 * Math.cos(aircraft.lat * Math.PI / 180)),
    ];
  }
  setInterval(() => {
    if (document.hidden) return;
    for (const item of moving) item.marker.setLatLng(positionNow(item));
  }, 1000);

  tiles.on('tileerror', () => {
    tileFailed = true;
    mapStatus.textContent = 'Mapový podklad sa nepodarilo načítať. Polohy lietadiel sú dostupné aj v tabuľke.';
  });

  function center() {
    if (circle) map.fitBounds(circle.getBounds(), { padding: [20, 20] });
  }
  centerButton.addEventListener('click', center);

  function setArea(area) {
    const changed = !currentArea || currentArea.lat !== area.lat || currentArea.lon !== area.lon || currentArea.radiusKm !== area.radiusKm;
    currentArea = area;
    if (circle) circle.remove();
    circle = L.circle([area.lat, area.lon], {
      radius: area.radiusKm * 1000,
      color: '#315f7b', weight: 1.5, dashArray: '6 6', fillOpacity: 0.035,
      interactive: false,
    }).addTo(map);
    document.querySelector('#map-heading').textContent = `Mapa: ${area.name}`;
    if (changed) center();
  }

  const detailsCache = new Map();

  // Trasu a majiteľa doplníme až po otvorení detailu.
  async function addDetails(marker, aircraft) {
    const popup = marker.getPopup().getContent();
    if (popup.dataset.details) return;
    popup.dataset.details = 'loading';
    const query = new URLSearchParams({ hex: aircraft.hex, callsign: aircraft.flight?.trim() ?? '' });
    const key = query.toString();
    try {
      let details = detailsCache.get(key);
      if (!details) {
        const response = await fetch(`/api/details?${key}`);
        if (!response.ok) throw new Error();
        details = await response.json();
        detailsCache.set(key, details);
      }
      const { origin, destination, owner } = details;
      const place = item => `${item.city} (${item.code})`;
      addLine(popup, origin && destination ? `Trasa: ${place(origin)} → ${place(destination)} (podľa callsignu)` : 'Trasa: neznáma');
      if (owner) addLine(popup, `Majiteľ: ${owner}`);
      marker.getPopup().update();
    } catch {
      delete popup.dataset.details;
    }
  }

  function addLine(popup, text) {
    const line = document.createElement('div');
    line.textContent = text;
    popup.append(line);
  }

  // Údaje, ktoré posiela priamo zdroj (stopy, uzly, stopy za minútu).
  function flightData({ alt_baro: altitude, gs, baro_rate: rate, desc }) {
    const lines = [];
    if (desc) lines.push(`Model: ${desc}`);
    if (altitude === 'ground') lines.push('Na zemi');
    else if (Number.isFinite(altitude)) lines.push(`Výška: ${(Math.round(altitude * 0.3048 / 10) * 10).toLocaleString('sk-SK')} m`);
    if (Number.isFinite(gs)) lines.push(`Rýchlosť: ${Math.round(gs * 1.852)} km/h`);
    if (Number.isFinite(rate) && altitude !== 'ground') {
      const speed = Math.abs(rate * 0.3048 / 60);
      lines.push(speed < 1 ? 'Letí vodorovne' : `${rate > 0 ? 'Stúpa' : 'Klesá'}: ${speed.toFixed(0)} m/s`);
    }
    return lines;
  }

  function popupFor(aircraft) {
    const popup = document.createElement('div');
    popup.className = 'flight-popup';
    const title = document.createElement('strong');
    title.textContent = aircraft.flight?.trim() || 'Neznámy let';
    popup.append(title);
    for (const text of [
      `Aerolinka: ${getAirline(aircraft.flight).name} (podľa callsignu)`,
      `Registrácia: ${aircraft.r ?? '—'}`,
      `Typ: ${aircraft.t === 'A388' ? 'Airbus A380 (A388)' : aircraft.t ?? '—'}`,
      ...flightData(aircraft),
      `Poloha: ${aircraft.lat.toFixed(4)}, ${aircraft.lon.toFixed(4)}`,
      Number.isFinite(aircraft.track) ? `Smer letu: ${Math.round(aircraft.track)}°` : 'Smer letu: nedostupný',
    ]) {
      const line = document.createElement('div');
      line.textContent = text;
      popup.append(line);
    }
    return popup;
  }

  function update(data) {
    setArea(data.area);
    // Odstránime staré polohy aj lietadlá, ktoré už zdroj nevracia.
    const openId = markers.getLayers().find(marker => marker.isPopupOpen())?.options.aircraftId;
    markers.clearLayers();
    moving = [];
    const receivedAt = performance.now();
    let located = 0;
    for (const aircraft of data.aircraft) {
      if (!Number.isFinite(aircraft.lat) || !Number.isFinite(aircraft.lon) || Math.abs(aircraft.lat) > 90 || Math.abs(aircraft.lon) > 180) continue;
      located++;
      const airline = getAirline(aircraft.flight);
      const special = aircraft.t === 'A388';
      const hasHeading = Number.isFinite(aircraft.track);
      const heading = hasHeading ? ((aircraft.track % 360) + 360) % 360 : 0;
      // SVG smeruje na sever. Číselný track otočí iba symbol, nie popis.
      const icon = L.divIcon({
        className: 'aircraft-marker', iconSize: [36, 36], iconAnchor: [18, 18],
        html: `<span class="plane-symbol${special ? ' special' : ''}${hasHeading ? '' : ' unknown-heading'}" style="transform:rotate(${heading}deg)"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${airline.color}" d="M12 1 14 9 22 15 22 18 14 15 14 20 17 22 17 23 12 21 7 23 7 22 10 20 10 15 2 18 2 15 10 9Z"/><path class="plane-body" d="M12 2 Q13 4 13 7 L13 20 12 21 11 20 11 7 Q11 4 12 2Z"/><path class="plane-tail" fill="${airline.accent}" d="M11 17H13V20L16 22 12 20.5 8 22 11 20Z"/></svg></span>`,
      });
      const callsign = aircraft.flight?.trim() || aircraft.r || 'Neznámy let';
      const marker = L.marker([aircraft.lat, aircraft.lon], {
        aircraftId: aircraft.hex, icon, title: `${callsign} · ${airline.name}`, alt: `${callsign}, ${airline.name}${special ? ', Airbus A380' : ''}`,
        zIndexOffset: special ? 1000 : 0,
      }).addTo(markers);
      const label = document.createElement('span');
      label.textContent = `${callsign} · ${airline.name}`;
      marker.bindTooltip(label, { direction: 'top', offset: [0, -14] });
      marker.bindPopup(popupFor(aircraft));
      marker.on('popupopen', () => addDetails(marker, aircraft));
      if (Number.isFinite(aircraft.gs) && hasHeading && aircraft.alt_baro !== 'ground') {
        const item = { marker, aircraft, receivedAt, ageSeconds: (data.ageMs ?? 0) / 1000 + (aircraft.seen_pos ?? 0) };
        moving.push(item);
        marker.setLatLng(positionNow(item));
      }
      // Otvorený detail ostane po obnovení otvorený a mapa sa nepohne.
      if (openId && aircraft.hex === openId) {
        marker.getPopup().options.autoPan = false;
        marker.openPopup();
      }
    }
    if (!tileFailed) {
      const missing = data.aircraft.length - located;
      mapStatus.textContent = `Na mape: ${located}${missing ? ` · bez polohy: ${missing}` : ''}. Klikni na lietadlo pre detail.`;
    }
  }

  return { update, setArea };
}
