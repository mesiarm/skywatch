import { setTimeout as delay } from 'node:timers/promises';
import { monitoringArea } from './config.js';
import { fetchAircraft } from './aircraft-source.js';

const watch = process.argv.includes('--watch');
// Zostáva v pamäti medzi načítaniami, kým tento proces beží.
const notifiedAircraft = new Set();

do {
  try {
    console.log(`[${new Date().toLocaleTimeString('sk-SK')}] Načítavam lietadlá: ${monitoringArea.name}, približne ${monitoringArea.radiusKm} km.`);
    const aircraftList = await fetchAircraft(monitoringArea);

    console.log(`Zdroj: adsb.lol. Nájdených lietadiel: ${aircraftList.length}`);
    console.table(aircraftList.map((aircraft) => ({
      callsign: aircraft.flight?.trim() || '—',
      registration: aircraft.r ?? '—',
      type: aircraft.t ?? '—',
      lat: aircraft.lat ?? '—',
      lon: aircraft.lon ?? '—',
    })));
    for (const aircraft of aircraftList) {
      if (aircraft.t === 'A388') {
        const aircraftId = aircraft.hex ?? aircraft.r;
        if (aircraftId && notifiedAircraft.has(aircraftId)) continue;

        const callsign = aircraft.flight?.trim() || 'neznámy let';
        const registration = aircraft.r ?? 'neznáma registrácia';
        console.log(`✈ UPOZORNENIE: Airbus A380 — ${callsign}, ${registration}!`);
        if (aircraftId) notifiedAircraft.add(aircraftId);
      }
    }
  } catch (error) {
    console.error('Lietadlá sa nepodarilo načítať:', error.message);
    if (error.cause) console.error('Príčina:', error.cause.message);
    if (!watch) process.exitCode = 1;
  }
  if (watch) {
    console.log('Ďalšie načítanie o 30 sekúnd. Zastavenie: Ctrl+C.');
    await delay(30_000);
  }
} while (watch);
