import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import webpush from 'web-push';

// Configure VAPID
const privateKey = process.env.VAPID_PRIVATE_KEY;
if (privateKey) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:zad-muslim@app.com',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    privateKey
  );
}

interface PrayerTimes {
  Fajr?: string;
  Dhuhr?: string;
  Asr?: string;
  Maghrib?: string;
  Isha?: string;
}

const PRAYER_AR: Record<string, string> = {
  Fajr: 'الفجر',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

async function fetchPrayerTimes(lat: number, lng: number, method: number, school: number): Promise<PrayerTimes> {
  try {
    const url = `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return {};
    const json = await res.json();
    return json.data?.timings || {};
  } catch (err) {
    console.error(`[Push Cron] Failed to fetch timings for ${lat},${lng}:`, err);
    return {};
  }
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

async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: object) {
  await webpush.sendNotification(
    { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
    JSON.stringify(payload),
    { TTL: 60 }
  );
}

const CHUNK_SIZE = 50;

export async function GET() {
  if (!privateKey) {
    return NextResponse.json({ status: 'skipped', reason: 'no_vapid' });
  }

  try {
    if (!db) return NextResponse.json({ error: 'DB not initialized' }, { status: 500 });

    // 1. Fetch active subscriptions (filter out those with high failure counts)
    const subscriptions = await db.pushSubscription.findMany({
      where: { failureCount: { lt: 10 } }
    });

    if (subscriptions.length === 0) {
      return NextResponse.json({ status: 'ok', sent: 0, reason: 'no_subscribers' });
    }

    const now = new Date();
    const currentMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    const currentDateStr = now.toISOString().slice(0, 10);
    const prayerKeys = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

    // 2. Group subscriptions by location/method for efficient API usage
    const groups = new Map<string, typeof subscriptions>();
    for (const sub of subscriptions) {
      const key = `${sub.lat.toFixed(2)}|${sub.lng.toFixed(2)}|${sub.method}|${sub.madhab}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(sub);
    }

    let totalSent = 0;
    let totalFailed = 0;

    // 3. Process groups
    for (const [config, subs] of groups.entries()) {
      const [lat, lng, method, madhab] = config.split('|').map(Number);
      
      // Fetch timings once per group
      const timings = await fetchPrayerTimes(lat, lng, method, madhab);
      if (!Object.keys(timings).length) continue;

      // Process users in this group in chunks
      for (let i = 0; i < subs.length; i += CHUNK_SIZE) {
        const chunk = subs.slice(i, i + CHUNK_SIZE);
        
        await Promise.allSettled(chunk.map(async (sub) => {
          try {
            let sentInThisCycle = false;

            // ─── 1) Adhan & Reminder ───
            if (sub.adhanEnabled || sub.reminderEnabled) {
              for (const prayer of prayerKeys) {
                const parsed = parseTime(timings[prayer] || '');
                if (!parsed) continue;

                const prayerMinutes = parsed.h * 60 + parsed.m;
                
                // Adhan
                if (sub.adhanEnabled && Math.abs(currentMinutes - prayerMinutes) <= 1) {
                  const sentKey = `sent-adhan-${prayer}-${currentDateStr}`;
                  if (sub.lastSalawatSent !== sentKey) { // Hijacking lastSalawatSent field temporarily or using a better check
                    await sendPush(sub, {
                      title: 'حان وقت الصلاة',
                      body: `حان وقت صلاة ${PRAYER_AR[prayer]} — الله أكبر`,
                      icon: '/icon.png',
                      prayer,
                      type: 'adhan',
                    });
                    sentInThisCycle = true;
                  }
                }

                // Reminder
                if (sub.reminderEnabled && Math.abs(currentMinutes - (prayerMinutes - sub.reminderMinutes)) <= 1) {
                   await sendPush(sub, {
                      title: 'تذكير بالصلاة',
                      body: `باقي ${sub.reminderMinutes} دقيقة على صلاة ${PRAYER_AR[prayer]}`,
                      icon: '/icon.png',
                      prayer,
                      type: 'reminder',
                    });
                    sentInThisCycle = true;
                }
              }
            }

            // ─── 2) Salawat ───
            if (sub.salawatEnabled && sub.salawatInterval > 0) {
              const minuteOfDay = now.getUTCHours() * 60 + now.getUTCMinutes();
              if (minuteOfDay % sub.salawatInterval === 0) {
                const salawatSlot = `S-${currentDateStr}-${currentMinutes}`;
                if (sub.lastSalawatSent !== salawatSlot) {
                  await sendPush(sub, {
                    title: 'اللهم صلِّ على محمد ﷺ',
                    body: 'لا تنسَ الصلاة على النبي ﷺ',
                    icon: '/icon.png',
                    type: 'salawat',
                  });
                  await db.pushSubscription.update({
                    where: { id: sub.id },
                    data: { lastSalawatSent: salawatSlot, failureCount: 0, lastAttempt: now }
                  });
                  totalSent++;
                }
              }
            }

            if (sentInThisCycle) {
              await db.pushSubscription.update({
                where: { id: sub.id },
                data: { failureCount: 0, lastAttempt: now }
              });
              totalSent++;
            }

          } catch (error: any) {
            totalFailed++;
            const status = error.statusCode;
            if (status === 404 || status === 410) {
              await db.pushSubscription.delete({ where: { id: sub.id } });
            } else {
              await db.pushSubscription.update({
                where: { id: sub.id },
                data: { failureCount: { increment: 1 }, lastAttempt: now }
              });
            }
          }
        }));
      }
    }

    return NextResponse.json({ status: 'ok', sent: totalSent, failed: totalFailed });
  } catch (error) {
    console.error('[Push Cron] Global Error:', error);
    return NextResponse.json({ status: 'error', error: String(error) }, { status: 500 });
  }
}
