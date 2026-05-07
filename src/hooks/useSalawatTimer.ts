'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { useSettingsStore } from '@/store/settings-store';
import { useWorkerTimer } from '@/hooks/useWorkerTimer';

export function useSalawatTimer() {
  const { salawatEnabled, salawatInterval, isLoaded } = useSettingsStore();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playCount, setPlayCount] = useState(0);
  
  // Use absolute timestamp to prevent drift
  const nextSalawatTimeRef = useRef<number | null>(null);
  const isAdhanPlayingRef = useRef(false);
  const isQueuedRef = useRef(false);

  // Create ONE audio element, load it once
  useEffect(() => {
    console.log('[SalawatTimer] Initializing audio element');
    const audio = new Audio('/audio/salawat.mp3');
    audio.volume = 1.0; 
    audio.preload = 'auto';
    audioRef.current = audio;

    const handleAdhanStarted = () => { isAdhanPlayingRef.current = true; };
    const handleAdhanFinished = () => {
      isAdhanPlayingRef.current = false;
      if (isQueuedRef.current) {
        console.log('[SalawatTimer] Adhan finished, playing queued salawat');
        playSalawat();
        isQueuedRef.current = false;
      }
    };

    window.addEventListener('adhan-started', handleAdhanStarted);
    window.addEventListener('adhan-finished', handleAdhanFinished);

    return () => {
      audio.pause();
      audioRef.current = null;
      window.removeEventListener('adhan-started', handleAdhanStarted);
      window.removeEventListener('adhan-finished', handleAdhanFinished);
    };
  }, []);

  // Play function
  const playSalawat = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    console.log('[SalawatTimer] ▶ Playing Salawat');
    audio.currentTime = 0;

    const playPromise = audio.play();
    if (playPromise) {
      playPromise.then(() => {
        setPlayCount(c => c + 1);
      }).catch((err) => {
        console.warn('[SalawatTimer] Playback deferred:', err.message);
      });
    }
  }, []);

  // Sync next trigger time with settings
  useEffect(() => {
    if (salawatEnabled && isLoaded) {
      // Whenever enabled or interval changes, we schedule the next playback
      // We set it to (interval) minutes from NOW.
      const next = Date.now() + salawatInterval * 60 * 1000;
      nextSalawatTimeRef.current = next;
      console.log(`[SalawatTimer] Scheduled: ${new Date(next).toLocaleTimeString()} (Interval: ${salawatInterval}m)`);
    } else {
      nextSalawatTimeRef.current = null;
      isQueuedRef.current = false;
    }
  }, [salawatEnabled, salawatInterval, isLoaded]);

  // Precise ticking via Worker
  useWorkerTimer(useCallback(() => {
    if (!salawatEnabled || !isLoaded || !nextSalawatTimeRef.current) return;

    const now = Date.now();
    if (now >= nextSalawatTimeRef.current) {
      if (isAdhanPlayingRef.current) {
        console.log('[SalawatTimer] Queuing due to Adhan');
        isQueuedRef.current = true;
      } else {
        playSalawat();
      }
      
      // Schedule next exactly based on interval
      nextSalawatTimeRef.current = now + salawatInterval * 60 * 1000;
    }
  }, [salawatEnabled, isLoaded, salawatInterval, playSalawat]));

  return { playSalawat, playCount };
}
