import { NextRequest, NextResponse } from 'next/server';
import { scoreViewerCookie } from '@/lib/score/session';

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  for (const name of [scoreViewerCookie, 'ct_score_verified_mobile']) {
    response.cookies.set(name, '', { path: '/', maxAge: 0, httpOnly: true,
      secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
  }
  return response;
}
