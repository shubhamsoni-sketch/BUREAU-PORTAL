const DEFAULT_API_VERSION = '2025-01-01';

type CashfreeScope = 'b2c' | 'score';

function config(scope: CashfreeScope = 'b2c') {
  const score = scope === 'score';
  const clientId = score ? process.env.SCORE_CASHFREE_CLIENT_ID || '' : process.env.CASHFREE_CLIENT_ID || process.env.CASHFREE_APP_ID || '';
  const clientSecret = score ? process.env.SCORE_CASHFREE_CLIENT_SECRET || '' : process.env.CASHFREE_CLIENT_SECRET || process.env.CASHFREE_SECRET_KEY || '';
  const environment = (score ? process.env.SCORE_CASHFREE_ENV || 'production' : process.env.CASHFREE_ENV || 'production').toLowerCase();
  return {
    clientId,
    clientSecret,
    apiVersion: process.env.CASHFREE_API_VERSION || DEFAULT_API_VERSION,
    baseUrl: environment === 'sandbox' ? 'https://sandbox.cashfree.com/pg' : 'https://api.cashfree.com/pg',
    mode: environment === 'sandbox' ? 'sandbox' : 'production',
  };
}

export function cashfreeMode(scope: CashfreeScope = 'b2c') {
  return config(scope).mode;
}

async function cashfreeFetch(path: string, init?: RequestInit, scope: CashfreeScope = 'b2c') {
  const value = config(scope);
  if (!value.clientId || !value.clientSecret) throw new Error('Cashfree payment gateway is not configured');

  const response = await fetch(`${value.baseUrl}${path}`, {
    ...init,
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'x-api-version': value.apiVersion,
      'x-client-id': value.clientId,
      'x-client-secret': value.clientSecret,
      ...(init?.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message || data?.type || `Cashfree request failed with ${response.status}`;
    throw new Error(message);
  }
  return data;
}

export function createCashfreeOrder(input: {
  orderId: string;
  amount: number;
  requestId: string;
  mobile: string;
  returnUrl?: string;
}, scope: CashfreeScope = 'b2c') {
  return cashfreeFetch('/orders', {
    method: 'POST',
    body: JSON.stringify({
      order_id: input.orderId,
      order_amount: input.amount,
      order_currency: 'INR',
      customer_details: {
        customer_id: input.requestId,
        customer_name: 'CreditTrust Customer',
        customer_phone: input.mobile,
      },
      order_meta: {
        ...(scope === 'score' ? { notify_url: `${(process.env.SCORE_PUBLIC_URL || 'https://score.credittrust.in').replace(/\/$/, '')}/api/score/webhook/cashfree` } : {}),
        return_url: input.returnUrl || `${process.env.NEXT_PUBLIC_APP_URL || 'https://credittrust.in'}/get-my-report?request_id=${encodeURIComponent(input.requestId)}&order_id={order_id}`,
      },
      order_note: `CreditTrust financial report ${input.requestId}`,
    }),
  }, scope);
}

export function getCashfreeOrder(orderId: string, scope: CashfreeScope = 'b2c') {
  return cashfreeFetch(`/orders/${encodeURIComponent(orderId)}`, { method: 'GET' }, scope);
}
