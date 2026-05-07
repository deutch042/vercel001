import { NextRequest, NextResponse } from 'next/server';
import azkarData from '@/data/azkar.json';
import { withCors } from '@/middleware/cors';
import { checkRateLimit } from '@/middleware/rate-limit';

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') || 'unknown';
  if (!checkRateLimit(ip)) {
    const response = NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    return withCors(response);
  }

  try {
    const response = NextResponse.json(azkarData);
    return withCors(response);
  } catch (error) {
    console.error('Failed to fetch azkar:', error);
    const response = NextResponse.json(
      { error: 'Failed to fetch azkar' },
      { status: 500 }
    );
    return withCors(response);
  }
}
