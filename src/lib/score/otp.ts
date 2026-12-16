import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

const COOKIE = 'ct_score_verified_mobile';
const TTL = 30 * 60;
function key() {
  const secret = process.env.SCORE_OTP_SECRET;
  if (!secret || secret.length < 32) throw new Error('OTP secret unavailable');
  return secret;
}
function sign(value: string) { return createHmac('sha256', key()).update(value).digest('hex'); }
export function scoreOtpHash(id: string, otp: string) { return sign(`score-otp:${id}:${otp}`); }
export function scoreIpHash(ip: string) { return sign(`score-ip:${ip}`); }
export function scoreOtpOriginAllowed(request: NextRequest) {
  return request.headers.get('origin') === request.nextUrl.origin;
}
export function setScoreMobile(response: NextResponse, viewer: string, mobile: string) {
  const payload = `${viewer}.${mobile}.${Math.floor(Date.now() / 1000) + TTL}`;
  response.cookies.set(COOKIE, `${payload}.${sign(`score-mobile:${payload}`)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: TTL,
  });
}
export function hasScoreMobile(request: NextRequest, viewer: string, mobile: string) {
  const parts = (request.cookies.get(COOKIE)?.value || '').split('.');
  if (parts.length !== 4) return false;
  const [id, phone, expires, mac] = parts;
  const now = Math.floor(Date.now() / 1000);
  if (id !== viewer || phone !== mobile || !/^\d+$/.test(expires) || Number(expires) <= now
      || Number(expires) > now + TTL || !/^[0-9a-f]{64}$/.test(mac)) return false;
  return timingSafeEqual(Buffer.from(mac, 'hex'), Buffer.from(sign(`score-mobile:${id}.${phone}.${expires}`), 'hex'));
}
