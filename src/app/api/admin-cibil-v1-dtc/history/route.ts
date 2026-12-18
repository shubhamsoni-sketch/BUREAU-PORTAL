import { NextRequest, NextResponse } from 'next/server';
import { bearerToken, requireAdmin } from '@/lib/supabase/admin';
import { providerPdfUrl } from '@/lib/bureau/dtc-result';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(bearerToken(request));
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  const params = request.nextUrl.searchParams;
  const id = params.get('id');
  if (id) {
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400, headers });
    const { data, error } = await auth.supabase.from('admin_dtc_report_requests').select('*').eq('id', id).maybeSingle();
    if (error || !data) return NextResponse.json({ error: 'Saved request unavailable' }, { status: error ? 500 : 404, headers });
    if (params.get('format') === 'json') {
      if (!data.raw_response) return NextResponse.json({ error: 'No provider JSON was returned for this request.' }, { status: 404, headers });
      return new NextResponse(JSON.stringify(data.raw_response, null, 2), { headers: { ...headers, 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="dtc-${id}.json"` } });
    }
    if (params.get('format') === 'pdf') {
      if (!data.pdf_path || data.pdf_path !== `${id}.pdf`) return NextResponse.json({ error: 'No archived PDF is available. Check the saved request details.' }, { status: 404, headers });
      const result = await auth.supabase.storage.from('admin-dtc-reports').download(data.pdf_path);
      if (result.error || !result.data) return NextResponse.json({ error: 'PDF archive unavailable' }, { status: 502, headers });
      return new NextResponse(result.data, { headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="dtc-${id}.pdf"` } });
    }
    return NextResponse.json({ success: true, report: { ...data, pdf_url: providerPdfUrl(data.pdf_url) } }, { headers });
  }
  const page = Math.max(0, Math.min(100000, Number(params.get('page')) || 0));
  let query = auth.supabase.from('admin_dtc_report_requests')
    .select('id,customer_name,pan,mobile,status,transaction_id,http_status,business_status,pdf_path,error,pdf_error,created_at', { count: 'exact' });
  const search = (params.get('search') || '').replace(/[^a-zA-Z0-9 @._-]/g, '').slice(0, 100).trim();
  if (search) query = query.or(`customer_name.ilike.%${search}%,pan.ilike.%${search}%,mobile.ilike.%${search}%,transaction_id.ilike.%${search}%`);
  for (const field of ['from', 'to']) {
    const date = params.get(field);
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) query = field === 'from' ? query.gte('created_at', date + 'T00:00:00+05:30') : query.lte('created_at', date + 'T23:59:59.999+05:30');
  }
  const { data, count, error } = await query.order('created_at', { ascending: false }).order('id').range(page * 50, page * 50 + 49);
  if (error) return NextResponse.json({ error: 'Unable to load DTC history.' }, { status: 500, headers });
  return NextResponse.json({ success: true, reports: data, total: count ?? 0 }, { headers });
}
