import { NextRequest, NextResponse } from 'next/server';
import { getCached, setCache } from '@/lib/cache';
import { withCors } from '@/middleware/cors';
import { z } from 'zod';

// FIX: Zod validation schema for prayer API params
const PrayerParamsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).default(31.0421),
  lng: z.coerce.number().min(-180).max(180).default(31.3428),
  method: z.coerce.number().int().min(0).max(15).default(5),
  school: z.coerce.number().int().min(0).max(4).default(0),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

const BASE = 'https://api.aladhan.com/v1';

function normalizeTimings(data: Record<string, unknown>) {
  const map: Record<string, string> = {};
  for (const [key, val] of Object.entries(data)) {
    if (['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Sunset', 'Maghrib', 'Isha', 'Midnight'].includes(key)) {
      let timeStr = '';
      if (typeof val === 'string') {
        timeStr = val;
      } else if (val && typeof val === 'object' && 'time' in val) {
        timeStr = String((val as { time: string }).time);
      }
      const cleaned = timeStr.replace(/\s*\(.*?\)\s*$/, '').trim();
      if (/^\d{1,2}:\d{2}$/.test(cleaned)) {
        map[key] = cleaned;
      }
    }
  }
  return map;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  // FIX: Parse and validate all params with Zod
  const rawParams = {
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
    method: searchParams.get('method'),
    school: searchParams.get('school'),
    year: searchParams.get('year'),
    month: searchParams.get('month'),
  };

  const parseResult = PrayerParamsSchema.safeParse({
    lat: rawParams.lat ?? undefined,
    lng: rawParams.lng ?? undefined,
    method: rawParams.method ?? undefined,
    school: rawParams.school ?? undefined,
    year: rawParams.year ? parseInt(rawParams.year) : undefined,
    month: rawParams.month ? parseInt(rawParams.month) : undefined,
  });

  if (!parseResult.success) {
    console.error('[Prayer API] Invalid params:', parseResult.error.issues);
    return withCors(NextResponse.json(
      { error: 'Invalid parameters', details: parseResult.error.issues },
      { status: 400 }
    ));
  }

  const { lat, lng, method, school, year, month } = parseResult.data;
  const monthly = searchParams.get('monthly');

  try {
    if (monthly && year && month) {
      const cacheKey = `prayer-calendar-${lat}-${lng}-${method}-${school}-${year}-${month}`;
      const cached = getCached<unknown>(cacheKey, 24 * 60 * 60 * 1000);
      if (cached) return withCors(NextResponse.json(cached));

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(
          `${BASE}/calendarByCity/${year}/${month}?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}`,
          { next: { revalidate: 86400 }, signal: controller.signal }
        );
        clearTimeout(timeoutId);
        if (res.ok) {
          const data = await res.json();
          setCache(cacheKey, data, 24 * 60 * 60 * 1000);
          return withCors(NextResponse.json(data));
        }
      } catch (e) {
        clearTimeout(timeoutId);
      }
      // FIX: Return error status instead of 200 for monthly calendar fallback
      return withCors(NextResponse.json({ error: 'Failed to fetch prayer calendar' }, { status: 503 }));
    }

    const ts = Math.floor(Date.now() / 1000);
    const cacheKey = `prayer-today-${lat}-${lng}-${method}-${school}`;
    const cached = getCached<unknown>(cacheKey, 30 * 60 * 1000);
    if (cached) return withCors(NextResponse.json(cached));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    
    try {
      const res = await fetch(
        `${BASE}/timings/${ts}?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}`,
        { next: { revalidate: 1800 }, signal: controller.signal }
      );
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const timings = normalizeTimings(data.data.timings);
        const hijri = data.data.date.hijri;
        const gregorian = data.data.date.gregorian;

        const result = {
          timings,
          date: {
            gregorian: `${gregorian.day} ${gregorian.month.en} ${gregorian.year}`,
            hijri: {
              day: hijri.day,
              month: String(hijri.month.number),
              monthAr: hijri.month.ar,
              monthEn: hijri.month.en,
              year: hijri.year,
              designation: hijri.designation,
              weekday: hijri.weekday,
            },
          },
          meta: data.data.meta,
        };

        setCache(cacheKey, result, 30 * 60 * 1000);
        return withCors(NextResponse.json(result));
      }
    } catch (e) {
      clearTimeout(timeoutId);
    }

    // Default static fallback to prevent 500 errors
    const fallbackData = {
      timings: {
        Fajr: "04:00",
        Sunrise: "05:30",
        Dhuhr: "12:00",
        Asr: "15:30",
        Sunset: "18:30",
        Maghrib: "18:30",
        Isha: "20:00"
      },
      date: {
        gregorian: "01 Jan 2025",
        hijri: {
          day: "01",
          month: "09",
          monthAr: "رمضان",
          monthEn: "Ramadan",
          year: "1446",
          designation: { abbreviated: "AH", expanded: "Anno Hegirae" },
          weekday: { en: "Friday", ar: "الجمعة" }
        }
      },
      meta: { timezone: "Africa/Cairo" },
      isFallback: true,
    };
    return withCors(NextResponse.json(fallbackData));
  } catch (error) {
    const fallbackData = {
      timings: { Fajr: "04:00", Sunrise: "05:30", Dhuhr: "12:00", Asr: "15:30", Sunset: "18:30", Maghrib: "18:30", Isha: "20:00" },
      date: { gregorian: "01 Jan 2025", hijri: { day: "01", month: "09", monthAr: "رمضان", monthEn: "Ramadan", year: "1446", designation: { abbreviated: "AH", expanded: "Anno Hegirae" }, weekday: { en: "Friday", ar: "الجمعة" } } },
      meta: { timezone: "Africa/Cairo" },
      isFallback: true,
    };
    return withCors(NextResponse.json(fallbackData));
  }
}
