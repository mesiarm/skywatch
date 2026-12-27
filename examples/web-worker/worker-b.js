self.addEventListener('message', (event) => {
  const portToA = event.data.port;

  // Správy z A prichádzajú na port, nie na self.
  portToA.onmessage = (message) => {
    const result = message.data * 2;

    // Hlásenie pre stránku; hlavné vlákno tento výsledok nepreposiela A.
    self.postMessage({ type: 'log', text: `B: prijal som ${message.data} od A. B → A cez port: odpovedám ${result}.` });
    portToA.postMessage(result);
  };

  self.postMessage({ type: 'ready', text: 'B: mám port a počúvam správy od A.' });
});
