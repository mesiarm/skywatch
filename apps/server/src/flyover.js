// Výpočet, či lietadlo preletí blízko zadaného miesta.
const KM_PER_DEGREE = 111.32;
const KNOT_KMS = 1.852 / 3600;

// Vráti najmenšiu vzdialenosť v najbližších `horizonS` sekundách a kedy nastane.
export function closestApproach(aircraft, home, horizonS = 60) {
  const { lat, lon, gs = 0, track, seen_pos: age = 0 } = aircraft;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (aircraft.alt_baro === 'ground' || age > 30) return null;

  // Na pár desiatkach km stačí rovinná aproximácia (x = východ, y = sever).
  let x = (lon - home.lon) * KM_PER_DEGREE * Math.cos(home.lat * Math.PI / 180);
  let y = (lat - home.lat) * KM_PER_DEGREE;
  const speed = Number.isFinite(track) ? gs * KNOT_KMS : 0;
  const vx = speed ? speed * Math.sin(track * Math.PI / 180) : 0;
  const vy = speed ? speed * Math.cos(track * Math.PI / 180) : 0;
  // Poloha je stará `age` sekúnd, posunieme ju na teraz.
  x += vx * age;
  y += vy * age;

  const squared = vx * vx + vy * vy;
  const inSeconds = squared ? Math.min(horizonS, Math.max(0, -(x * vx + y * vy) / squared)) : 0;
  return { distanceKm: Math.hypot(x + vx * inSeconds, y + vy * inSeconds), inSeconds };
}
