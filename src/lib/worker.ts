/**
 * Web Worker for reliable background timing.
 * This runs in a separate thread and is less likely to be throttled by browsers.
 */

let timer: ReturnType<typeof setInterval> | null = null;

self.onmessage = (e: MessageEvent) => {
  if (e.data === 'start') {
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      self.postMessage('tick');
    }, 1000); // Tick every second for high precision checks
  } else if (e.data === 'stop') {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }
};
