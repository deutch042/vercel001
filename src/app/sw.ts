// @ts-nocheck
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist, NetworkFirst, CacheFirst } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: any;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/fonts\.(?:gstatic)\.com\/.*/i,
      handler: new CacheFirst({
        cacheName: "google-fonts-webfonts",
      }),
    },
    {
      urlPattern: /^https:\/\/fonts\.(?:googleapis)\.com\/.*/i,
      handler: new CacheFirst({
        cacheName: "google-fonts-stylesheets",
      }),
    },
    {
      urlPattern: /\.(?:eot|otf|ttc|ttf|woff|woff2|font.css)$/i,
      handler: new CacheFirst({
        cacheName: "static-font-assets",
      }),
    },
    {
      urlPattern: /\.(?:jpg|jpeg|gif|png|svg|ico|webp)$/i,
      handler: new CacheFirst({
        cacheName: "static-image-assets",
      }),
    },
    {
      urlPattern: /\.(?:mp3|wav|ogg)$/i,
      handler: new CacheFirst({
        cacheName: "static-audio-assets",
      }),
    },
    {
      urlPattern: /\/_next\/image\?url=.+$/i,
      handler: new NetworkFirst({
        cacheName: "next-image",
      }),
    },
    {
      urlPattern: /\.(?:js|css)$/i,
      handler: new NetworkFirst({
        cacheName: "static-assets",
      }),
    },
    {
      urlPattern: /\/_next\/data\/.+\/.+\.json$/i,
      handler: new NetworkFirst({
        cacheName: "next-data",
      }),
    },
    // Cache prayer times specifically so our offline check can find them
    {
      urlPattern: ({ url }) => url.pathname.startsWith('/api/prayer'),
      handler: new NetworkFirst({
        cacheName: "zad-muslim-cache",
        plugins: [
          {
            cacheDidUpdate: async ({ cacheName, request, response }) => {
               if (cacheName === 'zad-muslim-cache') {
                 const cloned = response.clone();
                 const data = await cloned.json();
                 const prayerCacheResponse = new Response(JSON.stringify(data), {
                   headers: { 'Content-Type': 'application/json' },
                 });
                 const cache = await caches.open('zad-muslim-cache');
                 await cache.put('/api/prayer-cache', prayerCacheResponse);
               }
            }
          }
        ]
      }),
    },
  ],
});

// Setup Serwist listeners
serwist.addEventListeners();

// ═══════════════════════════════════════════════════════════════
//  Zad Muslim - Custom Logic for Background Sync & Push
// ═══════════════════════════════════════════════════════════════

const PRAYER_AR: Record<string, string> = {
  Fajr: 'الفجر',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

async function getCachedPrayerTimes() {
  const data = await caches.match('/api/prayer-cache');
  if (!data) return null;
  try {
    return await data.json();
  } catch {
    return null;
  }
}

async function getSettings() {
  const data = await caches.match('/api/settings-cache');
  if (!data) return {
    adhanEnabled: true,
    reminderEnabled: false,
    reminderMinutes: 10,
    salawatEnabled: false,
    salawatInterval: 5,
    lastSalawatSent: '',
  };
  try {
    return await data.json();
  } catch {
    return {
      adhanEnabled: true,
      reminderEnabled: false,
      reminderMinutes: 10,
      salawatEnabled: false,
      salawatInterval: 5,
      lastSalawatSent: '',
    };
  }
}

async function saveSettings(settings: object) {
  const response = new Response(JSON.stringify(settings), {
    headers: { 'Content-Type': 'application/json' },
  });
  const cache = await caches.open('zad-muslim-cache');
  await cache.put('/api/settings-cache', response);
}

function parseTime(timeStr: string): { h: number; m: number } | null {
  if (!timeStr) return null;
  const cleaned = timeStr.replace(/\s*\(.*?\)/, '').trim();
  const parts = cleaned.split(':');
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return { h, m };
}

function showNotif(title: string, body: string, tag: string, requireInteraction: boolean = false) {
  self.registration.showNotification(title, {
    body,
    icon: '/icon.png',
    badge: '/icon.png',
    tag,
    renotify: true,
    requireInteraction,
    actions: [{ action: 'dismiss', title: 'إغلاق' }],
    data: { url: '/', type: tag.split('-')[0] },
  });
}

// ─── Activation & Periodic Sync Registration ───
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Register periodic background sync for offline notifications
      if ('periodicSync' in self.registration) {
        try {
          await self.registration.periodicSync.register('prayer-check', {
            minInterval: 60 * 1000,
          });
          await self.registration.periodicSync.register('salawat-check', {
            minInterval: 5 * 60 * 1000,
          });
          console.log('[SW] Periodic Sync registered');
        } catch (err) {
          console.log('[SW] Periodic Sync failed:', err.message);
        }
      }
    })()
  );
});

// ─── Background Sync Events ───
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'prayer-check') {
    event.waitUntil(checkPrayerTimesOffline());
  } else if (event.tag === 'salawat-check') {
    event.waitUntil(checkSalawatOffline());
  }
});

async function checkPrayerTimesOffline() {
  const cached = await getCachedPrayerTimes();
  const settings = await getSettings();
  if (!cached?.timings || !settings.adhanEnabled) return;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const currentDateStr = now.toISOString().slice(0, 10);
  const prayerKeys = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

  for (const prayer of prayerKeys) {
    const parsed = parseTime(cached.timings[prayer]);
    if (!parsed) continue;

    const prayerMinutes = parsed.h * 60 + parsed.m;
    if (Math.abs(currentMinutes - prayerMinutes) <= 1) {
      const sentKey = `sent-adhan-${prayer}-${currentDateStr}`;
      const alreadySent = await caches.match(`/api/${sentKey}`);
      if (alreadySent) continue;

      showNotif('حان وقت الصلاة', `حان وقت صلاة ${PRAYER_AR[prayer]}`, `adhan-${prayer}`, true);
      const cache = await caches.open('zad-muslim-cache');
      await cache.put(`/api/${sentKey}`, new Response('sent'));
    }
  }
}

async function checkSalawatOffline() {
  const settings = await getSettings();
  if (!settings.salawatEnabled || settings.salawatInterval <= 0) return;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const currentDateStr = now.toISOString().slice(0, 10);
  const salawatSlot = `${currentDateStr}-${Math.floor(currentMinutes / settings.salawatInterval)}`;

  if (settings.lastSalawatSent === salawatSlot) return;

  showNotif('اللهم صلِّ على محمد ﷺ', 'لا تنسَ الصلاة على النبي ﷺ', `salawat-${salawatSlot}`);
  await saveSettings({ ...settings, lastSalawatSent: salawatSlot });
}

// ─── Push Notifications ───
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data?.json() || {};
  } catch {
    data = { title: 'زاد مسلم', body: event.data?.text() || '' };
  }

  const { title, body, prayer, type } = data;
  const tag = type === 'adhan' ? `adhan-${prayer}` : 'zad-muslim-notification';

  event.waitUntil(
    self.registration.showNotification(title || 'زاد مسلم', {
      body: body || '',
      icon: '/icon.png',
      badge: '/icon.png',
      tag,
      renotify: true,
      requireInteraction: type === 'adhan',
      data: { url: '/', type: type || 'general' },
    })
  );
});

// ─── Notification Interaction ───
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === '/' && 'focus' in client) return client.focus();
      }
      return clients.openWindow('/');
    })
  );
});
