import { hasCibilV1Report } from './cibil-v1-report-adapter';

const ENDPOINT = 'https://optim.co.in/custom_api/';
const TIMEOUT_MS = 35_000;

export type CibilV1Request = {
  cust_fname: string;
  cust_mname?: string;
  cust_lname: string;
  cust_pan: string;
  cust_phone: string;
};

export class CibilV1OutcomeUnknownError extends Error {
  constructor() {
    super('CIBIL V1 request outcome is unknown; check provider status before retrying.');
  }
}

export function validateCibilV1Request(input: CibilV1Request): string | null {
  if (!input.cust_fname.trim() || !input.cust_lname.trim()
    || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(input.cust_pan.trim().toUpperCase())
    || !/^[6-9][0-9]{9}$/.test(input.cust_phone.replace(/\D/g, ''))) {
    return 'Enter first and last name, a valid PAN, and a 10-digit mobile number.';
  }
  return null;
}

export async function requestCibilV1(input: CibilV1Request) {
  const publicKey = process.env.CIBIL_V1_DTC_PUBLIC_KEY;
  const secretKey = process.env.CIBIL_V1_DTC_SECRET_KEY;
  if (!publicKey || !secretKey) throw new Error('CIBIL V1 DTC credentials are not configured.');
  const validationError = validateCibilV1Request(input);
  if (validationError) throw new Error(validationError);

  const form = new FormData();
  form.set('request', 'request_crv1');
  form.set('server_data', '');
  form.set('payload', JSON.stringify({
    cust_fname: input.cust_fname.trim(),
    cust_mname: (input.cust_mname || '').trim(),
    cust_lname: input.cust_lname.trim(),
    cust_pan: input.cust_pan.trim().toUpperCase(),
    cust_phone: input.cust_phone.replace(/\D/g, ''),
  }));
  form.set('api_public_key', publicKey);
  form.set('api_secret_key', secretKey);

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      body: form,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CibilV1OutcomeUnknownError();
  }

  let data: Record<string, unknown>;
  try {
    const parsed: unknown = await response.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid provider JSON');
    data = parsed as Record<string, unknown>;
  } catch {
    throw new CibilV1OutcomeUnknownError();
  }

  const assets = findAssets(data);
  const businessStatus = typeof assets?.ResponseStatus === 'string' ? assets.ResponseStatus : null;
  const wrapped = data.data && typeof data.data === 'object' ? data.data as Record<string, unknown> : {};
  const reportResponse = wrapped.report_response && typeof wrapped.report_response === 'object'
    ? wrapped.report_response as Record<string, unknown> : {};
  const topLevelSuccess = data.success === true || (data.status === 200 && reportResponse.success === true);
  const ok = response.ok && topLevelSuccess && hasCibilV1Report(data);
  return {
    ok,
    status: response.status,
    data,
    businessStatus,
    error: ok ? null : String(data.error || 'Report not generated. Review the provider response before retrying.'),
  };
}

function findAssets(raw: unknown): Record<string, unknown> | null {
  const queue: unknown[] = [raw];
  const seen = new Set<unknown>();
  while (queue.length && seen.size < 5000) {
    const value = queue.shift();
    if (!value || typeof value !== 'object' || seen.has(value)) continue;
    seen.add(value);
    if (Array.isArray(value)) {
      queue.push(...value);
      continue;
    }
    const row = value as Record<string, unknown>;
    if (row.GetCustomerAssetsResponse && typeof row.GetCustomerAssetsResponse === 'object')
      return row.GetCustomerAssetsResponse as Record<string, unknown>;
    queue.push(...Object.values(row).filter((child) => child && typeof child === 'object'));
  }
  return null;
}
