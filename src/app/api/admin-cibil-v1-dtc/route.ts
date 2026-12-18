import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { bearerToken, requireAdmin } from '@/lib/supabase/admin';
import { inspectDtcResult } from '@/lib/bureau/dtc-result';

export const runtime = 'nodejs';
export const maxDuration = 60;
const TABLE = 'admin_dtc_report_requests';
const BUCKET = 'admin-dtc-reports';
const LIMIT = 15 * 1024 * 1024;
const value = (input: unknown) => typeof input === 'string' ? input.trim() : '';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function pdfBytes(response: Response) {
  if (!response.ok || Number(response.headers.get('content-length')) > LIMIT || !response.body) throw new Error('PDF unavailable');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    size += chunk.length;
    if (size > LIMIT) { await reader.cancel(); throw new Error('PDF exceeds archive limit'); }
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('Invalid PDF');
  return bytes;
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(bearerToken(request));
  if ('error' in auth) return json({ success: false, error: auth.error }, auth.status);
  const publicKey = process.env.CIBIL_V1_DTC_PUBLIC_KEY;
  const secretKey = process.env.CIBIL_V1_DTC_SECRET_KEY;
  if (!publicKey || !secretKey) return json({ success: false, error: 'CIBIL V1 DTC credentials are not configured.' }, 503);
  let input: Record<string, unknown>;
  try { input = await request.json(); if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error(); }
  catch { return json({ success: false, error: 'Invalid JSON request.' }, 400); }
  if (input.consentConfirmed !== true) return json({ success: false, error: 'Customer authorization must be confirmed.' }, 400);
  const payload = {
    cust_fname: value(input.cust_fname), cust_mname: value(input.cust_mname), cust_lname: value(input.cust_lname),
    cust_pan: value(input.cust_pan).toUpperCase(), cust_phone: value(input.cust_phone).replace(/\D/g, ''),
  };
  if (!payload.cust_fname || !payload.cust_lname || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(payload.cust_pan) || !/^[6-9][0-9]{9}$/.test(payload.cust_phone)) {
    return json({ success: false, error: 'Enter first and last name, a valid PAN, and a 10-digit mobile number.' }, 400);
  }
  const id = value(input.requestId) || randomUUID();
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return json({ success: false, error: 'Invalid request ID.' }, 400);
  const { error: insertError } = await auth.supabase.from(TABLE).insert({
    id, requested_by: auth.user.id, customer_name: [payload.cust_fname, payload.cust_mname, payload.cust_lname].filter(Boolean).join(' '),
    pan: payload.cust_pan, mobile: payload.cust_phone, request_payload: payload,
  });
  // Fail closed before a billable pull if an audit row cannot be created.
  if (insertError) return json({ success: false, error: insertError.code === '23505' ? 'This request was already submitted. Check Customer Master; do not pull again.' : 'Unable to save request history. No provider request was sent.' }, 409);
  const save = async (fields: Record<string, unknown>) => {
    const { error } = await auth.supabase.from(TABLE).update({ ...fields, updated_at: new Date().toISOString() }).eq('id', id);
    return !error;
  };
  const form = new FormData();
  form.set('request', 'request_crv1_pdf'); form.set('server_data', '');
  form.set('payload', JSON.stringify(payload)); form.set('api_public_key', publicKey); form.set('api_secret_key', secretKey);
  try {
    const response = await fetch('https://optim.co.in/custom_api/', { method: 'POST', body: form, cache: 'no-store', signal: AbortSignal.timeout(35_000) });
    let directPdf: Buffer | null = null;
    let data: Record<string, unknown> | null = null;
    if (response.ok && response.headers.get('content-type')?.includes('application/pdf')) directPdf = await pdfBytes(response);
    else {
      const raw = await response.text();
      try { data = JSON.parse(raw); if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(); }
      catch {
        await save({ status: 'unknown', http_status: response.status, error: 'Provider returned non-JSON content. Check processing status before retrying.' });
        return json({ success: false, historyId: id, error: 'Provider returned non-JSON content. Check processing status before retrying.' }, 502);
      }
    }
    const parsed = inspectDtcResult(data, response.ok);
    const success = !!directPdf || parsed.success;
    const error = success ? null : value(data?.error) || value(data?.msg) || 'Report not confirmed. Check provider status before retrying.';
    const saved = await save({ status: success ? 'success' : 'failed', raw_response: data, http_status: response.status,
      transaction_id: parsed.transactionId, business_status: parsed.businessStatus, pdf_url: parsed.pdfUrl, error });
    let pdfPath: string | null = null;
    let pdfWarning: string | null = null;
    if (directPdf || parsed.pdfUrl) {
      try {
        const bytes = directPdf || await pdfBytes(await fetch(parsed.pdfUrl!, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10_000) }));
        const path = `${id}.pdf`;
        const upload = await auth.supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'application/pdf', upsert: false });
        if (upload.error) throw new Error('Archive unavailable');
        if (!await save({ pdf_path: path, pdf_error: null })) throw new Error('Archive reference unavailable');
        pdfPath = path;
      } catch {
        pdfWarning = 'PDF was returned but could not be archived. Use the provider link if available; do not repeat the report pull.';
        await save({ pdf_error: pdfWarning });
      }
    }
    return json({ success, historyId: id, httpStatus: response.status, businessStatus: parsed.businessStatus, error,
      result: data, pdfAvailable: !!pdfPath, providerPdfUrl: parsed.pdfUrl,
      warning: [!saved ? 'Response could not be saved. Download JSON now; do not repeat the pull.' : null, pdfWarning].filter(Boolean).join(' ') || null,
    }, success ? 200 : 422);
  } catch {
    const error = 'Provider request timed out or could not connect. It may still have processed the request; check status before retrying.';
    await save({ status: 'unknown', error });
    return json({ success: false, historyId: id, error }, 504);
  }
}
