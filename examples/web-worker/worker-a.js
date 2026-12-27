let portToB;

// Tento listener prijíma riadiace správy od hlavného vlákna.
self.addEventListener('message', (event) => {
  const message = event.data;

  if (message.type === 'connect') {
    portToB = message.port;

    // Tento listener prijíma odpoveď priamo od B cez kanál.
    portToB.onmessage = (reply) => {
      self.postMessage({ type: 'log', text: `A: cez port som prijal od B výsledok ${reply.data}.` });
      self.postMessage({ type: 'done', value: reply.data });
    };

    self.postMessage({ type: 'ready', text: 'A: mám port a počúvam odpovede od B.' });
  } else if (message.type === 'send') {
    self.postMessage({ type: 'log', text: `A → B cez port: posielam ${message.value}.` });
    portToB.postMessage(message.value);
  }
});
