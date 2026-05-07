import { NextResponse } from 'next/server';
import { withCors } from '@/middleware/cors';

// Using the working radio data from islamic-radio-api
const RADIO_API_URL = 'https://raw.githubusercontent.com/uthumany/islamic-radio-api/main/server/radio_data.json';

export async function GET() {
  try {
    console.log('[Radio API] Fetching stations from:', RADIO_API_URL);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    const fetchResponse = await fetch(RADIO_API_URL, {
      next: { revalidate: 3600 },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!fetchResponse.ok) {
      console.error('[Radio API] Response not OK:', fetchResponse.status);
      throw new Error(`HTTP ${fetchResponse.status}`);
    }
    
    const data = await fetchResponse.json();
    
    if (!data || !data.radios) {
      console.error('[Radio API] Invalid response structure');
      throw new Error('Invalid API response');
    }
    
    const stations = data.radios;
    
    if (!Array.isArray(stations) || stations.length === 0) {
      console.error('[Radio API] No stations in response');
      throw new Error('No stations available');
    }
    
    console.log('[Radio API] Successfully fetched', stations.length, 'stations');
    const response = NextResponse.json({ radios: stations });
    return withCors(response);
    
  } catch (error) {
    console.error('[Radio API] Error:', error);

    // FIX: Return proper error status code instead of 200 for failures
    // Client can distinguish success from fallback mode
    const response = NextResponse.json({
      radios: [
        {
          id: 1,
          name: "إذاعة القرآن الكريم من القاهرة",
          url: "https://stream.radiojar.com/8s5u5tpdtwzuv",
          img: "https://apkdownmod.com/thumbnail?src=images/appsicon/2020/08/app-image-5f42ba68a61b1.jpg",
          nameEn: "Holy Quran Radio from Cairo",
          description: "Live Quran radio from Cairo",
          country: "Egypt",
          genres: ["Quran", "Islamic"],
          frequency: "FM 96.1"
        }
      ],
      fallback: true,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 503 }); // FIX: 503 instead of 200
    return withCors(response);
  }
}
