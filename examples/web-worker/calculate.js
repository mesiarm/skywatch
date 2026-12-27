// Zámerne zamestná procesor približne na zadaný čas.
// Oba režimy používajú rovnaký výpočet; porovnávame reakcie stránky, nie rýchlosť.
export function calculate(durationMs) {
  const start = performance.now();
  let operations = 0;
  let sum = 0;

  do {
    for (let i = 0; i < 10_000; i++) {
      sum += Math.sqrt(i);
    }
    operations += 10_000;
  } while (performance.now() - start < durationMs);

  return { sum, operations, elapsedMs: Math.round(performance.now() - start) };
}
