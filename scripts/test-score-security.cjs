const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');
const { NextRequest, NextResponse } = require('next/server');
function load(file, mocks = {}, env = {}, fetch = () => { throw Error('Unexpected network call'); }) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { module, exports: module.exports, Buffer, Date, AbortSignal, fetch,
    process: { env }, require: name => name === 'server-only' ? {} : mocks[name] || require(name) });
  return module.exports;
}
(async () => {
  const otp = load('src/lib/score/otp.ts', {}, { SCORE_OTP_SECRET: 'synthetic-test-secret-not-production-123', NODE_ENV: 'production' });
  const res = NextResponse.json({});
  otp.setScoreMobile(res, 'viewer-a', '9999999999');
  const cookie = res.cookies.get('ct_score_verified_mobile').value;
  const req = value => new NextRequest('https://score.credittrust.in/api/score/start', { headers: { cookie: `ct_score_verified_mobile=${value}` } });
  assert.equal(otp.hasScoreMobile(req(cookie), 'viewer-a', '9999999999'), true);
  assert.equal(otp.hasScoreMobile(req(cookie), 'viewer-b', '9999999999'), false);
  assert.equal(otp.hasScoreMobile(req(cookie), 'viewer-a', '8888888888'), false);
  assert.equal(otp.hasScoreMobile(req(cookie.slice(0, -1) + (cookie.endsWith('0') ? '1' : '0')), 'viewer-a', '9999999999'), false);
  assert.equal(otp.hasScoreMobile(req(''), 'viewer-a', '9999999999'), false);
  assert.equal(otp.scoreOtpOriginAllowed(req(cookie)), false);
  assert.notEqual(otp.scoreOtpHash('a', '123456'), otp.scoreOtpHash('b', '123456'));
  console.log('PASS signed mobile proof, owner/phone binding, tamper and origin checks');
  let result = { state: 'SUBMIT_ACCEPTED', transactionId: 'test-tx', statusCode: 200 };
  const sms = load('src/lib/score/sms.ts', {}, { SCORE_SMS_USERNAME: 'test', SCORE_SMS_PASSWORD: 'test', SCORE_SMS_SENDER: 'CRTRUS', SCORE_SMS_TEMPLATE_ID: 'test', SCORE_SMS_ENTITY_ID: 'test' }, async (url, opts) => {
    assert.equal(url, 'https://pgapi.sparc.smartping.io/fe/api/v1/message');
    const body = JSON.parse(opts.body);
    assert.equal(body.message.recipient, '919999999999');
    assert.ok(body.message.text.endsWith('\n\n-CREDITTRUST'));
    return { ok: true, json: async () => result };
  });
  assert.equal(await sms.sendScoreOtp('9999999999', '654321', 'test'), 'test-tx');
  result = { state: 'REJECTED', statusCode: 200 };
  await assert.rejects(() => sms.sendScoreOtp('9999999999', '654321', 'test'));
  console.log('PASS provider acceptance checks; HTTP 200 rejection cannot verify mobile');
  let writes = 0;
  const payment = { id: 'p', request_id: 'r', amount_inr: 99, currency: 'INR', status: 'created' };
  const report = { status: 'payment_pending' };
  const db = { from(table) {
    let patch; const filters = [];
    const q = { select: () => q, eq: (k,v) => { filters.push([k,v]); return q; },
      maybeSingle: async () => ({ data: payment, error: null }),
      update: p => { patch=p; return q; },
      then: resolve => { const row=table==='score_payments'?payment:report;
        if(filters.every(([k,v]) => k==='id'||row[k]===v)){Object.assign(row,patch); writes++;}
        return Promise.resolve({error:null}).then(resolve); } }; return q;
  } };
  let amount = 99;
  const webhook = load('src/app/api/score/webhook/cashfree/route.ts', {
    '@/lib/supabase/admin': { createAdminClient: () => db },
    '@/lib/b2c/cashfree': { getCashfreeOrder: async () => ({ order_amount:amount,order_currency:'INR',order_status:'PAID',customer_details:{customer_id:'r'} }) },
  }, { SCORE_CASHFREE_CLIENT_SECRET:'synthetic-key' });
  const raw = JSON.stringify({data:{order:{order_id:'CTS_12345678901234567890'}}});
  const timestamp = String(Date.now());
  const signed = crypto.createHmac('sha256','synthetic-key').update(timestamp+raw).digest('base64');
  const event = signature => new NextRequest('https://score.credittrust.in/api/score/webhook/cashfree', { method:'POST',body:raw,headers:{'x-webhook-timestamp':timestamp,'x-webhook-signature':signature} });
  assert.equal((await webhook.POST(event('invalid'))).status,401); assert.equal(writes,0);
  amount=100; assert.equal((await webhook.POST(event(signed))).status,409); assert.equal(writes,0);
  amount=99; assert.equal((await webhook.POST(event(signed))).status,200); assert.equal(payment.status,'paid'); assert.equal(report.status,'paid');
  report.status='generated'; assert.equal((await webhook.POST(event(signed))).status,200); assert.equal(report.status,'generated');
  console.log('PASS webhook signature, amount match and duplicate-event state safety');
  console.log('All security tests passed. No SMS, payment or bureau request sent.');
})().catch(error => { console.error(error); process.exitCode=1; });
