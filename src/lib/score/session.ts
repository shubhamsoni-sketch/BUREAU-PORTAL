import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

const COOKIE = 'ct_score_viewer';
const MAX_AGE = 60 * 60 * 24 * 30;

function key() {
  const value = process.env.SCORE_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!value) throw new Error('Score session key is not configured');
  return value;
}

function signature(id: string) {
  return createHmac('sha256', key()).update(`score-viewer:${id}`).digest('hex');
}

export function getScoreViewer(request: NextRequest): string | null {
  return readScoreViewer(request.cookies.get(COOKIE)?.value || '');
}

export function readScoreViewer(value: string): string | null {
  const [id, received] = value.split('.');
  if (!/^[0-9a-f-]{36}$/i.test(id || '') || !received || !/^[0-9a-f]{64}$/i.test(received)) return null;
  const expected = Buffer.from(signature(id), 'hex');
  const actual = Buffer.from(received, 'hex');
  return timingSafeEqual(expected, actual) ? id : null;
}

export const scoreViewerCookie = COOKIE;

export function newScoreViewer() { return randomUUID(); }

export function setScoreViewer(response: NextResponse, id: string) {
  response.cookies.set(COOKIE, `${id}.${signature(id)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
    path: '/', maxAge: MAX_AGE,
  });
}
