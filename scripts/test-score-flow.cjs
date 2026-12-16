// Runs actual route handlers with an in-memory database and no network access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { NextRequest } = require('next/server');
const { randomUUID } = require('node:crypto');

function load(file, mocks, env = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.resolve(file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: (name) => {
      if (name in mocks) return mocks[name];
      if (name === 'next/server') return require(name);
      throw new Error(`Unexpected dependency: ${name}`);
    },
    process: { env }, console: { error() {} }, Date, Buffer, Uint8Array,
    crypto: { randomUUID },
    fetch: () => { throw new Error('Network access forbidden in tests'); },
  }, { filename: file });
  return module.exports;
}

function database(tables) {
  return { from(name) {
    const filters = [];
    let patch, inserted;
    const query = {
      select() { return query; },
      eq(key, value) { filters.push([key, value]); return query; },
      limit() { return query; },
      update(value) { patch = value; return query; },
      insert(value) { inserted = value; return query; },
      run(single = false) {
        tables[name] ||= [];
        if (inserted) { tables[name].push({ id: randomUUID(), ...inserted }); inserted = null; }
        const rows = tables[name].filter(row => filters.every(([key, value]) => row[key] === value));
        if (patch) { rows.forEach(row => Object.assign(row, patch)); patch = null; }
        return { data: single ? rows[0] || null : rows, error: null };
      },
      single() { return Promise.resolve(query.run(true)); },
      maybeSingle() { return Promise.resolve(query.run(true)); },
      then(resolve, reject) { return Promise.resolve(query.run()).then(resolve, reject); },
    };
    return query;
  } };
}

const id = '12345678-1234-1234-1234-123456789abc';
const viewer = 'test-viewer';
const request = (body, url = '/api/score/test') => new NextRequest(`http://localhost${url}`, {
  method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
});
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`PASS ${name}`); }

(async () => {
  const tables = { score_service_settings: [{ id: 1, report_price_inr: 99 }], score_report_requests: [], score_payments: [] };
  const db = database(tables);
  let admin = false;
  let hasSession = true;
  let orders = 0, pulls = 0;
  let gateway = { order_status: 'PAID', order_amount: 99, order_currency: 'INR', customer_details: { customer_id: id } };
  const mocks = {
    '@/lib/supabase/admin': { createAdminClient: () => db, bearerToken: () => null,
      requireAdmin: async () => admin ? { supabase: db, user: { id: 'test-admin' } } : { error: 'Unauthorized', status: 401 } },
    '@/lib/score/session': { getScoreViewer: () => hasSession ? viewer : null },
    '@/lib/score/pricing': { getScorePrice: async () => tables.score_service_settings[0].report_price_inr },
    '@/lib/b2c/cashfree': { cashfreeMode: scope => { assert.equal(scope, 'score'); return 'sandbox'; },
      createCashfreeOrder: async (input, scope) => { assert.equal(scope, 'score'); orders++; return { payment_session_id: 'test-session' }; },
      getCashfreeOrder: async (orderId, scope) => { assert.equal(scope, 'score'); return gateway; } },
    '@/lib/score/cibil-v1-report-adapter': { adaptCibilV1Report: () => ({ consumerCreditData: [] }) },
    '@/lib/score/cibil-v1-provider': { CibilV1OutcomeUnknownError: class extends Error {},
      requestCibilV1: async () => { pulls++; return { ok: true, data: { synthetic: true } }; } },
  };
  const pricing = load('src/app/api/admin-score-price/route.ts', mocks);
  await test('admin pricing rejects unauthorized access', async () => {
    assert.equal((await pricing.GET(request({}))).status, 401);
    assert.equal((await pricing.PUT(request({ amount: 1 }))).status, 401);
  });
  admin = true;
  await test('admin pricing rejects invalid amounts', async () => {
    for (const amount of [null, 0, -1, 10001, '99.999', 'abc']) assert.equal((await pricing.PUT(request({ amount }))).status, 400);
    assert.equal(tables.score_service_settings[0].report_price_inr, 99);
  });
  await test('admin price update is returned by GET', async () => {
    assert.equal((await pricing.PUT(request({ amount: 149.5 }))).status, 200);
    assert.equal((await (await pricing.GET(request({}))).json()).amount, 149.5);
  });
  const report = { id, viewer_id: viewer, status: 'ready_for_payment', mobile: '9999999999', full_name: 'Synthetic Customer', pan: 'ABCDE1234F', consent_at: '2026-12-16T00:00:00Z' };
  tables.score_report_requests.push(report);
  const order = load('src/app/api/score/create-order/route.ts', mocks, { SCORE_CHECKOUT_ENABLED: 'true' });
  await test('unverified mobile cannot create order', async () => {
    assert.equal((await order.POST(request({ request_id: id, expected_amount: 149.5 }))).status, 409); assert.equal(orders, 0);
  });
  report.mobile_verified_at = '2026-12-16T00:00:00Z';
  await test('stale displayed price cannot create order', async () => {
    assert.equal((await order.POST(request({ request_id: id, expected_amount: 99 }))).status, 409); assert.equal(orders, 0);
  });
  await test('order uses server price and prevents repeat creation', async () => {
    assert.equal((await order.POST(request({ request_id: id, expected_amount: 149.5 }))).status, 200);
    assert.equal(tables.score_payments[0].amount_inr, 149.5);
    assert.equal((await order.POST(request({ request_id: id, expected_amount: 149.5 }))).status, 409); assert.equal(orders, 1);
  });
  const verify = load('src/app/api/score/verify-payment/route.ts', mocks);
  const paymentBody = { request_id: id, order_id: tables.score_payments[0].order_id };
  await test('gateway amount mismatch cannot mark paid', async () => {
    assert.equal((await verify.POST(request(paymentBody))).status, 409); assert.equal(report.status, 'payment_pending');
  });
  gateway.order_amount = 149.5;
  gateway.order_status = 'ACTIVE';
  await test('pending gateway order cannot mark paid', async () => {
    assert.equal((await verify.POST(request(paymentBody))).status, 409); assert.equal(report.status, 'payment_pending');
  });
  gateway.order_status = 'PAID';
  await test('verified payment transitions to paid', async () => {
    assert.equal((await verify.POST(request(paymentBody))).status, 200); assert.equal(report.status, 'paid');
  });
  const generate = load('src/app/api/score/generate/route.ts', mocks);
  await test('report generation rejects missing session', async () => {
    hasSession = false; assert.equal((await generate.POST(request({ request_id: id }))).status, 401); hasSession = true;
  });
  await test('report is saved and repeated generation does not repull', async () => {
    assert.equal((await generate.POST(request({ request_id: id }))).status, 200);
    assert.equal(report.status, 'generated'); assert.ok(report.report_json); assert.ok(report.normalized_json);
    assert.equal((await generate.POST(request({ request_id: id }))).status, 200); assert.equal(pulls, 1);
  });
  mocks['@/lib/b2c/approved-credit-report'] = { renderApprovedCreditReportPdf: async input => {
    assert.ok(input.rawJson.body); return Buffer.from('%PDF-1.7 synthetic test');
  } };
  const download = load('src/app/api/score/download/route.ts', mocks);
  const downloadRequest = new NextRequest(`http://localhost/api/score/download?request_id=${id}`);
  await test('saved report download returns private PDF response', async () => {
    const response = await download.GET(downloadRequest);
    assert.equal(response.status, 200); assert.equal(response.headers.get('content-type'), 'application/pdf');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  });
  await test('another viewer cannot download report', async () => {
    report.viewer_id = 'another-viewer'; assert.equal((await download.GET(downloadRequest)).status, 404);
  });
  console.log(`${passed} mocked route integration checks passed; no external calls or production writes.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
