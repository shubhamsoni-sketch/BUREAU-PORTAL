const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
function load(file, mocks = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => mocks[name] || require(name), Buffer, Response, FormData, AbortSignal, URL, ...globals }, { filename: file });
  return exports;
}
const helper = load('src/lib/bureau/dtc-result.ts');
const sample = { status: 200, data: { transaction_uuid: 'synthetic-transaction', report_response: { success: true, response: { GetCustomerAssetsResponse: { ResponseStatus: 'Success' } } } }, pdf_response: { status: true, generated: true, report_url: 'https://report.verifyal.com/storage/test.pdf' } };
assert.equal(helper.inspectDtcResult(sample, true).success, true);
assert.equal(helper.inspectDtcResult(sample, false).success, false);
for (const url of ['http://report.verifyal.com/storage/test.pdf', 'https://evil.test/storage/test.pdf', 'https://report.verifyal.com.evil.test/storage/test.pdf', 'https://u:p@report.verifyal.com/storage/test.pdf', 'https://report.verifyal.com:444/storage/test.pdf', 'https://report.verifyal.com/else/test.pdf']) assert.equal(helper.providerPdfUrl(url), null);
assert.equal(helper.inspectDtcResult({ success: true, provider_response: { response: { GetCustomerAssetsResponse: { ResponseStatus: 'Success' } } } }, true).success, true);
assert.equal(helper.inspectDtcResult({ status: 300, error_code: 'CORP_NOT_VERIFIED' }, true).success, false);

async function scenario(options = {}) {
  const saves = []; const calls = []; const uploads = [];
  const supabase = { from: () => ({ insert: async row => { saves.push(row); return { error: options.insertError || null }; }, update: row => ({ eq: async () => { saves.push(row); return { error: options.saveError || null }; } }) }),
    storage: { from: () => ({ upload: async (path, bytes) => { uploads.push({ path, bytes }); return { error: options.uploadError || null }; } }) } };
  const route = load('src/app/api/admin-cibil-v1-dtc/route.ts', { '@/lib/supabase/admin': { bearerToken: () => null, requireAdmin: async () => options.unauthorized ? { error: 'Unauthorized', status: 401 } : { user: { id: 'synthetic-admin' }, supabase } }, '@/lib/bureau/dtc-result': helper }, {
    process: { env: { CIBIL_V1_DTC_PUBLIC_KEY: 'test', CIBIL_V1_DTC_SECRET_KEY: 'test' } },
    fetch: async (url, init) => { calls.push(url); if (options.timeout) throw new Error('timeout');
      if (calls.length > 1) return new Response(options.badPdf ? 'not pdf' : '%PDF-1.7\nsynthetic', { headers: { 'content-type': 'application/pdf' } });
      assert.equal(init.body.get('request'), 'request_crv1_pdf');
      if (options.direct) return new Response('%PDF-1.7\nsynthetic', { headers: { 'content-type': 'application/pdf' } });
      return new Response(options.nonJson ? '<html>Error</html>' : JSON.stringify(options.result || sample), { status: 200 });
    },
  });
  const response = await route.POST({ json: async () => ({ cust_fname: 'Test', cust_lname: 'Customer', cust_pan: 'ABCDE1234F', cust_phone: '9000000000', consentConfirmed: !options.noConsent }) });
  return { body: await response.json(), status: response.status, saves, calls, uploads };
}
(async () => {
  let r = await scenario(); assert.equal(r.body.success, true); assert.equal(r.body.pdfAvailable, true); assert.equal(r.saves[1].raw_response.data.transaction_uuid, 'synthetic-transaction'); assert.equal(r.uploads.length, 1);
  r = await scenario({ result: { ...sample, pdf_response: null } }); assert.equal(r.body.success, true); assert.equal(r.body.pdfAvailable, false); assert.equal(r.calls.length, 1);
  r = await scenario({ result: { status: 300, msg: 'Corporate Account Not Verified' } }); assert.equal(r.body.success, false); assert.equal(r.saves[1].status, 'failed');
  r = await scenario({ timeout: true }); assert.equal(r.saves[1].status, 'unknown'); assert.equal(r.calls.length, 1);
  r = await scenario({ nonJson: true }); assert.equal(r.saves[1].status, 'unknown');
  r = await scenario({ unauthorized: true }); assert.equal(r.status, 401); assert.equal(r.calls.length, 0);
  r = await scenario({ noConsent: true }); assert.equal(r.status, 400); assert.equal(r.calls.length, 0);
  r = await scenario({ insertError: { code: '42501' } }); assert.equal(r.calls.length, 0); assert.equal(r.status, 409);
  r = await scenario({ insertError: { code: '23505' } }); assert.equal(r.calls.length, 0);
  r = await scenario({ badPdf: true }); assert.equal(r.body.success, true); assert.equal(r.body.pdfAvailable, false); assert.ok(r.body.warning); assert.ok(r.saves[1].raw_response);
  r = await scenario({ uploadError: {} }); assert.ok(r.body.warning); assert.equal(r.body.pdfAvailable, false);
  r = await scenario({ saveError: {} }); assert.ok(r.body.warning.includes('could not be saved'));
  r = await scenario({ direct: true }); assert.equal(r.body.success, true); assert.equal(r.body.pdfAvailable, true); assert.equal(r.body.result, null);
  console.log('PASS: DTC parsing, legacy shape, URL allowlist, JSON/PDF archive, missing PDF, business failure, timeout, malformed response, auth, consent, audit failure, duplicate ID, corrupt PDF, archive failure, save warning and direct PDF. No live provider calls.');
})().catch(e => { console.error(e); process.exitCode = 1; });
