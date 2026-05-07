'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { usePrayerTimes } from '@/hooks/usePrayerTimes';
import { useSettingsStore } from '@/store/settings-store';
import { useWorkerTimer } from '@/hooks/useWorkerTimer';
import { TRANSLATIONS } from '@/lib/constants';

// Map adhan sound setting to actual audio file path
const ADHAN_FILES: Record<string, string> = {
  algeria: '/audio/adhan-algeria.mp3',
  makka: '/audio/adhan-makka.mp3',
  rashed: '/audio/adhan-rashed.mp3',
};

// FIX: Store AudioContext in ref to enable proper cleanup on unmount
const adhanCtxRef = { ctx: null as AudioContext | null, timeoutId: null as ReturnType<typeof setTimeout> | null };

// Play a beautiful adhan-like tone using Web Audio API (fallback when no audio file)
function playDefaultAdhan() {
  console.log('[AdhanPlayer] Playing default Web Audio adhan');
  try {
    // FIX: Clear any existing AudioContext before creating new one
    if (adhanCtxRef.timeoutId) {
      clearTimeout(adhanCtxRef.timeoutId);
      adhanCtxRef.timeoutId = null;
    }
    if (adhanCtxRef.ctx) {
      adhanCtxRef.ctx.close().catch(() => {});
      adhanCtxRef.ctx = null;
    }

    const ctx = new AudioContext();
    adhanCtxRef.ctx = ctx;

    const playNote = (freq: number, startTime: number, duration: number, vol: number = 0.25) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.05);
      gain.gain.setValueAtTime(vol, startTime + duration - 0.1);
      gain.gain.linearRampToValueAtTime(0, startTime + duration);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const t = ctx.currentTime;

    // Opening takbeer phrase
    playNote(261.63, t, 0.8, 0.3);
    playNote(329.63, t + 0.6, 0.6, 0.25);
    playNote(392.00, t + 1.0, 0.8, 0.25);
    playNote(523.25, t + 1.6, 1.2, 0.3);

    // Main melodic phrase
    playNote(392.00, t + 3.0, 0.8, 0.25);
    playNote(440.00, t + 3.6, 0.8, 0.25);
    playNote(523.25, t + 4.2, 1.0, 0.28);
    playNote(587.33, t + 5.0, 0.6, 0.22);
    playNote(523.25, t + 5.4, 1.2, 0.28);

    // Second phrase
    playNote(392.00, t + 7.0, 0.8, 0.25);
    playNote(523.25, t + 7.6, 1.2, 0.3);
    playNote(587.33, t + 8.6, 0.6, 0.22);
    playNote(659.25, t + 9.0, 1.5, 0.3);

    // Final resolve
    playNote(523.25, t + 10.8, 0.6, 0.25);
    playNote(587.33, t + 11.2, 0.6, 0.25);
    playNote(523.25, t + 11.6, 2.0, 0.35);

    // FIX: Store timeout ID so it can be cleared on unmount
    adhanCtxRef.timeoutId = setTimeout(() => {
      if (adhanCtxRef.ctx) {
        adhanCtxRef.ctx.close().catch(() => {});
        adhanCtxRef.ctx = null;
        adhanCtxRef.timeoutId = null;
      }
    }, 15000);
  } catch {
    // Audio context not available
  }
}

const prayerArabic: Record<string, string> = {
  Fajr: '\u0627\u0644\u0641\u062C\u0631',
  Dhuhr: '\u0627\u0644\u0638\u0647\u0631',
  Asr: '\u0627\u0644\u0639\u0635\u0631',
  Maghrib: '\u0627\u0644\u0645\u063A\u0631\u0628',
  Isha: '\u0627\u0644\u0639\u0634\u0627\u0621',
};

export function useAdhanPlayer() {
  const { timings } = usePrayerTimes();
  const { adhanEnabled, adhanSound, isLoaded } = useSettingsStore();
  const notifiedPrayerRef = useRef<string | null>(null);

  // FIX: Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      // Clear any pending adhan timeouts
      if (adhanCtxRef.timeoutId) {
        clearTimeout(adhanCtxRef.timeoutId);
        adhanCtxRef.timeoutId = null;
      }
      if (adhanCtxRef.ctx) {
        adhanCtxRef.ctx.close().catch(() => {});
        adhanCtxRef.ctx = null;
      }
      // Reset notification ref to prevent stale state
      notifiedPrayerRef.current = null;
    };
  }, []);
  
  // Persistent audio element
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const isUnlockedRef = useRef(false);

  // Audio Context Unlocking Logic
  useEffect(() => {
    const unlock = () => {
      if (isUnlockedRef.current) return;
      console.log('[AdhanPlayer] Unlocking audio context');
      
      const silentAudio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA');
      silentAudio.play().catch(() => {});
      
      isUnlockedRef.current = true;
      window.removeEventListener('click', unlock);
      window.removeEventListener('touchstart', unlock);
    };

    window.addEventListener('click', unlock);
    window.addEventListener('touchstart', unlock);

    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.9;
    audioRef.current = audio;

    const onPlay = () => {
      setIsPlaying(true);
      window.dispatchEvent(new CustomEvent('adhan-started'));
    };
    const onPause = () => {
      setIsPlaying(false);
      window.dispatchEvent(new CustomEvent('adhan-finished'));
    };
    const onEnded = () => {
      setIsPlaying(false);
      window.dispatchEvent(new CustomEvent('adhan-finished'));
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.pause();
      audioRef.current = null;
      // FIX: Clean up AudioContext on unmount
      if (adhanCtxRef.timeoutId) {
        clearTimeout(adhanCtxRef.timeoutId);
        adhanCtxRef.timeoutId = null;
      }
      if (adhanCtxRef.ctx) {
        adhanCtxRef.ctx.close().catch(() => {});
        adhanCtxRef.ctx = null;
      }
    };
  }, []);
  
  const playAdhanSound = useCallback((soundName: string) => {
    const audio = audioRef.current;
    if (!audio) return Promise.resolve(false);
    
    const filePath = ADHAN_FILES[soundName];
    if (!filePath) return Promise.resolve(false);
    
    audio.src = filePath;
    audio.currentTime = 0;
    
    return audio.play().then(() => true).catch(() => false);
  }, []);
  
  const playAdhanTest = useCallback(() => {
    const currentSound = useSettingsStore.getState().adhanSound;
    window.dispatchEvent(new CustomEvent('adhan-playing', { detail: { prayerName: 'Test', prayerNameAr: '' } }));
    
    if (currentSound === 'default') {
      playDefaultAdhan();
    } else {
      playAdhanSound(currentSound).then((played) => {
        if (!played) playDefaultAdhan();
      });
    }
  }, [playAdhanSound]);
  
  const pauseAdhan = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const playAdhanPreview = useCallback((soundKey: string) => {
    if (soundKey === 'default') {
      playDefaultAdhan();
    } else {
      playAdhanSound(soundKey).then((played) => {
        if (!played) playDefaultAdhan();
      });
    }
  }, [playAdhanSound]);

  const triggerAdhan = useCallback(async (prayerName: string, prayerNameAr: string) => {
    const lang = useSettingsStore.getState().language;
    const t = TRANSLATIONS[lang];
    const currentSound = useSettingsStore.getState().adhanSound;

    console.log(`[AdhanPlayer] 🕌 ADHAN TRIGGERED for ${prayerNameAr}`);

    if (currentSound === 'default') {
      playDefaultAdhan();
    } else {
      const played = await playAdhanSound(currentSound);
      if (!played) {
        playDefaultAdhan();
      }
    }

    window.dispatchEvent(new CustomEvent('adhan-playing', { detail: { prayerName, prayerNameAr } }));
  }, [playAdhanSound]);

  // Reliable background check using Web Worker timer
  useWorkerTimer(useCallback(() => {
    if (!adhanEnabled || !isLoaded || !timings) return;

    const now = new Date();
    const prayerKeys = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

    for (const key of prayerKeys) {
      const timeStr = timings[key];
      if (!timeStr) continue;
      const cleaned = timeStr.replace(/\s*\(.*?\)/, '').trim();
      const parts = cleaned.split(':');
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (isNaN(h) || isNaN(m)) continue;

      const prayerTime = new Date();
      prayerTime.setHours(h, m, 0, 0);

      const diff = Math.abs(now.getTime() - prayerTime.getTime());

      if (diff <= 30000) {
        const dateKey = `${key}-${now.toDateString()}`;
        if (notifiedPrayerRef.current !== dateKey) {
          notifiedPrayerRef.current = dateKey;
          triggerAdhan(key, prayerArabic[key] || key);
        }
        return;
      }
    }
  }, [adhanEnabled, isLoaded, timings, triggerAdhan]));

  return { triggerAdhan, playAdhanTest, playAdhanPreview, pauseAdhan, isPlaying };
}
