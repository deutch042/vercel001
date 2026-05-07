'use client';

import { useEffect, useRef } from 'react';

/**
 * Custom hook to interface with a background Web Worker timer.
 * Uses an inline worker to avoid path resolution issues.
 */
export function useWorkerTimer(onTick: () => void) {
  const onTickRef = useRef(onTick);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let worker: Worker | null = null;

    try {
      // Inline worker code
      const workerCode = `
        let timer = null;
        self.onmessage = (e) => {
          if (e.data === 'start') {
            if (timer) clearInterval(timer);
            timer = setInterval(() => {
              self.postMessage('tick');
            }, 1000);
          } else if (e.data === 'stop') {
            if (timer) {
              clearInterval(timer);
              timer = null;
            }
          }
        };
      `;

      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      blobUrlRef.current = blobUrl;
      worker = new Worker(blobUrl);

      worker.onmessage = (e) => {
        if (e.data === 'tick') {
          onTickRef.current();
        }
      };

      worker.postMessage('start');
      console.log('[WorkerTimer] Inline worker started');
    } catch (error) {
      console.error('[WorkerTimer] Failed to start inline worker:', error);
      // Fallback to setInterval if worker fails
      const interval = setInterval(() => {
        onTickRef.current();
      }, 1000);
      return () => clearInterval(interval);
    }

    return () => {
      if (worker) {
        worker.postMessage('stop');
        worker.terminate();
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);
}
