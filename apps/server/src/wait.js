export function wait(ms) {
  return new Promise((resolve, reject) => {
    if (!Number.isFinite(ms) || ms < 0 || ms > 10000) {
      reject(new Error('Čas musí byť číslo od 0 do 10000 ms.'));
      return;
    }

    setTimeout(() => {
      resolve('Čakanie skončilo.');
    }, ms);
  });
}
