const button = document.querySelector('#send-between-workers');
const numberInput = document.querySelector('#number');
const messages = document.querySelector('#messages');

function log(text) {
  const item = document.createElement('li');
  item.textContent = text;
  messages.append(item);
}

button.addEventListener('click', () => {
  if (!numberInput.reportValidity() || numberInput.value === '') return;

  const value = Number(numberInput.value);
  messages.replaceChildren();
  button.disabled = true;

  const workerA = new Worker('./worker-a.js', { type: 'module' });
  const workerB = new Worker('./worker-b.js', { type: 'module' });
  const channel = new MessageChannel();
  let readyCount = 0;

  function cleanup() {
    workerA.terminate();
    workerB.terminate();
    button.disabled = false;
  }

  function receiveReport(event) {
    const message = event.data;

    if (message.type === 'ready') {
      log(message.text);
      readyCount++;
      if (readyCount === 2) {
        log(`Hlavné vlákno → A: začni s číslom ${value}.`);
        workerA.postMessage({ type: 'send', value });
      }
    } else if (message.type === 'log') {
      log(message.text);
    } else if (message.type === 'done') {
      log(`A → hlavné vlákno: hotovo, výsledok je ${message.value}.`);
      cleanup();
    }
  }

  workerA.addEventListener('message', receiveReport);
  workerB.addEventListener('message', receiveReport);

  for (const worker of [workerA, workerB]) {
    worker.addEventListener('error', () => {
      log('Chyba workeru. Podrobnosti nájdeš v konzole prehliadača.');
      cleanup();
    });
  }

  log('Hlavné vlákno: vytváram A, B a MessageChannel; každému prenášam jeden port.');
  workerA.postMessage({ type: 'connect', port: channel.port1 }, [channel.port1]);
  workerB.postMessage({ type: 'connect', port: channel.port2 }, [channel.port2]);
});
