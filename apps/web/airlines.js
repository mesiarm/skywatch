// Orientačné priradenie podľa ICAO prefixu callsignu, nie vlastníctva lietadla.
// Farby sú zjednodušené motívy aeroliniek, nie presný náter konkrétnej registrácie.
const airlines = {
  UAE: { name: 'Emirates', color: '#00843d', accent: '#d71920' },
  THY: { name: 'Turkish Airlines', color: '#c8102e', accent: '#c8102e' },
  RYR: { name: 'Ryanair', color: '#073590', accent: '#f1c933' },
  AUA: { name: 'Austrian Airlines', color: '#d81e33', accent: '#d81e33' },
  DLH: { name: 'Lufthansa', color: '#05164d', accent: '#f9ba00' },
  BAW: { name: 'British Airways', color: '#163b73', accent: '#ce2032' },
  KLM: { name: 'KLM', color: '#008acb', accent: '#008acb' },
  WZZ: { name: 'Wizz Air', color: '#c6007e', accent: '#542c82' },
  WMT: { name: 'Wizz Air Malta', color: '#c6007e', accent: '#542c82' },
  WUK: { name: 'Wizz Air UK', color: '#c6007e', accent: '#542c82' },
  SWR: { name: 'SWISS', color: '#c8102e', accent: '#c8102e' },
  BEL: { name: 'Brussels Airlines', color: '#ad003d', accent: '#173562' },
  AFR: { name: 'Air France', color: '#002157', accent: '#ef2538' },
  QTR: { name: 'Qatar Airways', color: '#5c0632', accent: '#8e959b' },
  AIC: { name: 'Air India', color: '#da0e29', accent: '#b18b52' },
  MSR: { name: 'EgyptAir', color: '#18386c', accent: '#c9a34b' },
  CES: { name: 'China Eastern', color: '#173e79', accent: '#d32435' },
};
const unknown = { name: 'Neznáma', color: '#52657a', accent: '#8292a3' };

export function getAirline(callsign) {
  const normalized = typeof callsign === 'string' ? callsign.trim().toUpperCase() : '';
  // Prefix musí nasledovať číslo; napríklad registráciu OE... nepovažujeme za let aerolinky.
  const prefix = normalized.match(/^([A-Z]{3})(?=\d)/)?.[1];
  return Object.hasOwn(airlines, prefix) ? airlines[prefix] : unknown;
}
