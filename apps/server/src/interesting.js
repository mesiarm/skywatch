// Ktoré lietadlá stoja za upozornenie. Vráti dôvod alebo null.
const EMERGENCIES = { 7500: 'Únos', 7600: 'Strata spojenia', 7700: 'Núdza' };
const RARE_TYPES = {
  A388: 'Airbus A380',
  B741: 'Boeing 747', B742: 'Boeing 747', B744: 'Boeing 747', B748: 'Boeing 747', B74S: 'Boeing 747',
  A124: 'Antonov An-124', A225: 'Antonov An-225', AN22: 'Antonov An-22',
  A3ST: 'Airbus Beluga', A337: 'Airbus BelugaXL', BLCF: 'Boeing Dreamlifter',
  B52: 'Bombardér B-52', C5M: 'C-5 Galaxy', CONC: 'Concorde',
};

export function interestingReason(aircraft) {
  if (Object.hasOwn(EMERGENCIES, aircraft.squawk)) return `${EMERGENCIES[aircraft.squawk]} (squawk ${aircraft.squawk})`;
  if (Object.hasOwn(RARE_TYPES, aircraft.t)) return RARE_TYPES[aircraft.t];
  // Bit 1 v dbFlags označuje v adsb.lol vojenské stroje.
  if (aircraft.dbFlags & 1) return 'Vojenský stroj';
  return null;
}
