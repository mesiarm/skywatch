import { calculate } from './calculate.js';

const worker = new Worker('./worker.js', { type: 'module' });
const workerButton = document.querySelector('#worker');
const mainButton = document.querySelector('#main');
const clickButton = document.querySelector('#click');
const result = document.querySelector('#result');
const ticks = document.querySelector('#ticks');
let clicks = 0;
let tickCount = 0;

clickButton.addEventListener('click', () => {
  clicks++;
  clickButton.textContent = `Kliknutia: ${clicks}`;
});

setInterval(() => {
  ticks.textContent = ++tickCount;
}, 100);

function start(message) {
  result.textContent = message;
  workerButton.disabled = true;
  mainButton.disabled = true;
}

function finish(data) {
  result.textContent = `Hotovo za ${data.elapsedMs} ms. Počet operácií: ${data.operations.toLocaleString('sk-SK')}. Súčet: ${Math.round(data.sum).toLocaleString('sk-SK')}.`;
  workerButton.disabled = false;
  mainButton.disabled = false;
}

workerButton.addEventListener('click', () => {
  start('Počíta Web Worker. Skús klikať na počítadlo a sleduj časovač.');
  worker.postMessage(3000);
});

worker.addEventListener('message', (event) => {
  finish(event.data);
});

worker.addEventListener('error', () => {
  result.textContent = 'Worker sa nepodarilo spustiť. Skontroluj konzolu prehliadača.';
  workerButton.disabled = false;
  mainButton.disabled = false;
});

mainButton.addEventListener('click', () => {
  start('Počíta hlavné vlákno. Stránka približne na 3 sekundy prestane reagovať.');

  // Dáme prehliadaču chvíľu zobraziť text. Samotný výpočet potom blokuje UI.
  setTimeout(() => {
    finish(calculate(3000));
  }, 50);
});
