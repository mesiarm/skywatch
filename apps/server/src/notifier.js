import { setTimeout as delay } from 'node:timers/promises';
import { fetchAircraft } from './aircraft-source.js';
import { monitoringArea } from './config.js';
import { closestApproach } from './flyover.js';
import { interestingReason } from './interesting.js';
import { CELL_DEGREES, cellOf } from './subscriptions.js';

const INTERVAL_MS = 30_000;
const REPEAT_AFTER_MS = 30 * 60_000;

export function formatMessage(aircraft, approach) {
  const name = aircraft.flight?.trim() || aircraft.r || aircraft.hex;
  const altitude = Number.isFinite(aircraft.alt_baro) ? `${Math.round(aircraft.alt_baro * 0.3048 / 10) * 10} m` : null;
  const when = approach.inSeconds < 5 ? 'práve teraz' : `o ${Math.round(approach.inSeconds)} s`;
  return {
    title: `✈ ${name} ${when}`,
    message: [interestingReason(aircraft), aircraft.t, aircraft.r, altitude, `${approach.distanceKm.toFixed(1)} km od teba`].filter(Boolean).join(' · '),
  };
}

export async function publish(topic, content) {
  const response = await fetch('https://ntfy.sh/', {
    method: 'POST',
    body: JSON.stringify({ topic, click: 'https://skywatch.mesiarm.sk', ...content }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`ntfy odpovedalo HTTP ${response.status}.`);
}

// Miesto z .env, ktoré dostáva upozornenia cez ntfy.
function ntfyTarget(env) {
  const topic = env.NTFY_TOPIC;
  if (!topic) return null;
  const lat = Number(env.HOME_LAT || monitoringArea.lat);
  const lon = Number(env.HOME_LON || monitoringArea.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    console.error('ntfy je vypnuté: HOME_LAT a HOME_LON musia byť čísla (s bodkou).');
    return null;
  }
  return { id: 'ntfy', lat, lon, send: content => publish(topic, content) };
}

export async function startNotifier(push, env = process.env) {
  const home = ntfyTarget(env);
  const radiusKm = Number(env.NOTIFY_RADIUS_KM || 30);
  if (!Number.isFinite(radiusKm)) {
    console.error('Notifikácie sú vypnuté: NOTIFY_RADIUS_KM musí byť číslo.');
    return;
  }
  // "príjemca hex" → kedy sme lietadlo naposledy videli nad ním
  const notified = new Map();
  console.log(`Notifikácie bežia, polomer ${radiusKm} km.`);

  while (true) {
    const targets = (push?.subscriptions() ?? []).map(subscription => ({
      id: subscription.endpoint,
      lat: subscription.lat,
      lon: subscription.lon,
      send: ({ title, message }) => push.send(subscription, { title, body: message }),
    }));
    if (home) targets.push(home);
    const now = Date.now();
    for (const [key, at] of notified) if (now - at > REPEAT_AFTER_MS) notified.delete(key);

    // Blízkych príjemcov obslúži jeden dotaz na zdroj dát.
    for (const [cell, group] of Map.groupBy(targets, cellOf)) {
      try {
        const [row, column] = cell.split(':').map(Number);
        // Okruh pokryje celú bunku, polomer upozornenia a 20 km náskok.
        const list = await fetchAircraft({
          lat: (row + 0.5) * CELL_DEGREES,
          lon: (column + 0.5) * CELL_DEGREES,
          radiusKm: radiusKm + 40,
        });
        await Promise.all(group.map(target => notify(target, list, radiusKm, notified)));
      } catch (error) {
        console.error('Kontrola preletov zlyhala:', error.message);
      }
      await delay(1000);
    }
    await delay(INTERVAL_MS);
  }
}

async function notify(target, list, radiusKm, notified) {
  for (const aircraft of list) {
    if (!interestingReason(aircraft)) continue;
    const approach = closestApproach(aircraft, target);
    if (!approach || approach.distanceKm > radiusKm) continue;
    const key = `${target.id} ${aircraft.hex}`;
    try {
      if (!notified.has(key)) await target.send(formatMessage(aircraft, approach));
      notified.set(key, Date.now());
    } catch (error) {
      console.error('Upozornenie sa nepodarilo odoslať:', error.message);
    }
  }
}
