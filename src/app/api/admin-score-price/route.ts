import { NextRequest, NextResponse } from 'next/server';
import { bearerToken, requireAdmin } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(bearerToken(request));
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { data, error } = await auth.supabase.from('score_service_settings')
    .select('report_price_inr,updated_at').eq('id', 1).single();
  if (error || !data) return NextResponse.json({ error: 'Price setting not available' }, { status: 503 });
  return NextResponse.json({ amount: Number(data.report_price_inr), updated_at: data.updated_at });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin(bearerToken(request));
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = await request.json().catch(() => null);
  const amount = Number(body?.amount);
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(String(body?.amount ?? '')) || !Number.isFinite(amount) || amount < 1 || amount > 10000) {
    return NextResponse.json({ error: 'Enter a price from ₹1 to ₹10,000 (up to two decimals).' }, { status: 400 });
  }
  const { data, error } = await auth.supabase.from('score_service_settings')
    .update({ report_price_inr: amount, updated_at: new Date().toISOString(), updated_by: auth.user.id })
    .eq('id', 1).select('report_price_inr,updated_at').single();
  if (error || !data) return NextResponse.json({ error: 'Price could not be saved' }, { status: 503 });
  return NextResponse.json({ amount: Number(data.report_price_inr), updated_at: data.updated_at });
}
