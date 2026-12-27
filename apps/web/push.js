const button = document.querySelector('#alerts-toggle');
const status = document.querySelector('#alerts-status');
let subscription = null;

async function post(path, body) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? 'Server požiadavku odmietol.');
}

const locate = () => new Promise((resolve, reject) => {
  navigator.geolocation.getCurrentPosition(
    position => resolve(position.coords),
    () => reject(new Error('Bez polohy nevieme, čo letí nad tebou. Povoľ ju v prehliadači a skús znova.')),
    { timeout: 20_000, maximumAge: 600_000 },
  );
});

function show(message) {
  button.textContent = subscription ? 'Vypnúť upozornenia' : 'Zapnúť upozornenia';
  if (message) status.textContent = message;
}

async function enable() {
  // Povolenie žiadame hneď po kliknutí, inak ho niektoré prehliadače zamietnu.
  if (await Notification.requestPermission() !== 'granted') {
    throw new Error('Upozornenia sú zakázané. Povoľ ich v nastaveniach stránky.');
  }
  status.textContent = 'Zisťujem polohu…';
  const { latitude, longitude } = await locate();
  const registration = await navigator.serviceWorker.ready;
  const { publicKey } = await (await fetch('/api/push/key')).json();
  const created = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  try {
    await post('/api/push/subscribe', { subscription: created.toJSON(), lat: latitude, lon: longitude });
  } catch (error) {
    await created.unsubscribe();
    throw error;
  }
  subscription = created;
  show('Upozornenia sú zapnuté pre tvoju terajšiu polohu. Ak sa presunieš, vypni ich a zapni znova.');
}

async function disable() {
  await post('/api/push/unsubscribe', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
  subscription = null;
  show('Upozornenia sú vypnuté a tvoja poloha je zmazaná.');
}

async function init() {
  const isIos = /iPhone|iPad/.test(navigator.userAgent);
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    status.textContent = isIos
      ? 'Na iPhone najprv pridaj stránku na plochu (Zdieľať → Pridať na plochu) a otvor ju z novej ikony.'
      : 'Tento prehliadač upozornenia nepodporuje.';
    return;
  }
  const response = await fetch('/api/push/key');
  if (!response.ok) return;
  await navigator.serviceWorker.register('/sw.js');
  subscription = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  show(subscription ? 'Upozornenia sú v tomto prehliadači zapnuté.' : null);
  button.hidden = false;
}

button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    await (subscription ? disable() : enable());
  } catch (error) {
    show(error.message);
  } finally {
    button.disabled = false;
  }
});

// Pri výpadku (napr. počas nasadenia) to o chvíľu skúsime znova.
function start() {
  init().catch(error => {
    status.textContent = `Upozornenia sa teraz nedajú nastaviť (${error.message}). Skúšam znova…`;
    setTimeout(start, 10_000);
  });
}
start();
