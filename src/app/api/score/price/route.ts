import { NextResponse } from 'next/server';
import { getScorePrice } from '@/lib/score/pricing';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const amount = await getScorePrice();
    return NextResponse.json({ amount, currency: 'INR' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Report price is temporarily unavailable' }, { status: 503 });
  }
}
