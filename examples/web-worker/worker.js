import { calculate } from './calculate.js';

// Správa z hlavného vlákna spustí výpočet v tomto samostatnom vlákne.
self.addEventListener('message', (event) => {
  const result = calculate(event.data);
  self.postMessage(result);
});
