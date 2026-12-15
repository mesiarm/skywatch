import { setTimeout as delay } from 'node:timers/promises';

export async function fetchAircraft(area) {
  const radiusNm = Math.ceil(area.radiusKm / 1.852);
  const url = `https://api.adsb.lol/v2/point/${area.lat}/${area.lon}/${radiusNm}`;
  let response;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      break;
    } catch (error) {
      const retryable = ['UND_ERR_CONNECT_TIMEOUT', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN'].includes(error.cause?.code);
      if (!retryable || attempt === 3) throw error;
      await delay(attempt * 1000);
    }
  }

  if (!response.ok) throw new Error(`API odpovedalo HTTP ${response.status}.`);
  const data = await response.json();
  if (!Array.isArray(data.ac)) throw new Error('API nevrátilo očakávané pole lietadiel ac.');
  return data.ac;
}
