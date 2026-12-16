import { NextRequest, NextResponse } from 'next/server';
import { requestIp } from '@/lib/b2c/security';
import { getScoreViewer, setScoreViewer } from '@/lib/score/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasScoreMobile } from '@/lib/score/otp';

export const runtime = 'nodejs';

function validDob(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date < new Date();
}

export async function POST(request: NextRequest) {
  if (process.env.SCORE_CHECKOUT_ENABLED !== 'true') return NextResponse.json({ error: 'Score checkout is not enabled.' }, { status: 503 });
  const body = await request.json().catch(() => null);
  const fullName = String(body?.full_name || '').trim().replace(/\s+/g, ' ');
  const mobile = String(body?.mobile || '').trim();
  const pan = String(body?.pan || '').trim().toUpperCase();
  const dob = String(body?.dob || '').trim();
  const address = String(body?.address || '').trim();
  const city = String(body?.city || '').trim();
  const state = String(body?.state || '').trim();
  const pincode = String(body?.pincode || '').trim();
  if (fullName.split(' ').length < 2 || fullName.length > 120 || !/^[6-9]\d{9}$/.test(mobile)
    || !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan) || !validDob(dob)
    || address.length < 5 || address.length > 300 || city.length < 2 || city.length > 80
    || state.length < 2 || state.length > 80 || !/^\d{6}$/.test(pincode) || body?.consent !== true) {
    return NextResponse.json({ error: 'Complete your name, credit profile and report consent.' }, { status: 400 });
  }
  try {
    const supabase = createAdminClient();
    const ip = requestIp(request);
    if (ip) {
      const { count, error: countError } = await supabase.from('score_report_requests')
        .select('id', { count: 'exact', head: true }).eq('consent_ip', ip)
        .gte('created_at', new Date(Date.now() - 10 * 60_000).toISOString());
      if (countError) throw countError;
      if ((count || 0) >= 5) return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, { status: 429 });
    }
    const viewerId = getScoreViewer(request);
    if (!viewerId || !hasScoreMobile(request, viewerId, mobile)) {
      return NextResponse.json({ error: 'Verify your mobile number before requesting a report.' }, { status: 401 });
    }
    const now = new Date().toISOString();
    const { data, error } = await supabase.from('score_report_requests').insert({
      viewer_id: viewerId, full_name: fullName, mobile, pan, dob, address, city, state, pincode,
      consent_at: now, consent_ip: ip, consent_user_agent: request.headers.get('user-agent'),
      status: 'ready_for_payment', mobile_verified_at: now, updated_at: now,
    }).select('id').single();
    if (error || !data) throw error || new Error('Unable to save request');
    const response = NextResponse.json({ request_id: data.id });
    setScoreViewer(response, viewerId);
    return response;
  } catch (error) {
    console.error('[score/start]', error);
    return NextResponse.json({ error: 'Unable to start the report request.' }, { status: 503 });
  }
}
