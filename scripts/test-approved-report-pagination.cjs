const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { execFileSync } = require('node:child_process');

function generator(source) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, { exports, process, Buffer, require: (id) => {
    if (id.includes('report-pdf')) return { renderHtmlPdf: () => { throw Error('Not used'); } };
    if (id.includes('cibil-v1-report-adapter')) return { adaptCibilV1Report: () => null };
    return require(id);
  } });
  return exports.generateApprovedCreditReportHtml;
}

(async () => {
  const { default: puppeteer } = await import('puppeteer-core');
  const browser = await puppeteer.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const file = 'src/lib/b2c/approved-credit-report.ts';
    const current = generator(fs.readFileSync(file, 'utf8'));
    const previous = generator(execFileSync('git', ['show', `HEAD:${file}`], { encoding: 'utf8' }));
    for (const count of [0, 1, 2, 42, 100]) {
      const accounts = Array.from({ length: count }, (_, i) => ({
        accountType: i % 2 ? '10' : '05', memberShortName: `Synthetic lender ${i + 1}`,
        currentBalance: 1000, paymentHistory: count === 2 && i === 0 ? '000058XXX'.repeat(120) : '000058XXX'.repeat(i % 4 + 1).repeat(3),
      }));
      const rawJson = { consumerCreditData: [{ names: [{ name: 'SYNTHETIC PAGINATION TEST' }], accounts, scores: [{ score: '714' }] }] };
      let oldPages;
      for (const [label, make] of [['before', previous], ['after', current]]) {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.setContent(make({ rawJson, reportId: 'synthetic-layout-test' }), { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const result = await page.evaluate(() => {
          const sheets = [...document.querySelectorAll('.page')].filter(p => p.querySelector('.history-card'));
          return {
            pages: sheets.length,
            ids: [...document.querySelectorAll('.history-card[id]')].map(c => c.id),
            buckets: document.querySelectorAll('.bucket').length,
            overflow: sheets.some(p => [...p.querySelectorAll('.history-card')].some(c => c.getBoundingClientRect().bottom > p.querySelector('.content').getBoundingClientRect().bottom - 15)),
            avoidableGaps: sheets.slice(0, -1).filter((p, i) => {
              const cards = p.querySelectorAll('.history-card');
              const last = cards[cards.length - 1].getBoundingClientRect();
              const next = sheets[i + 1].querySelector('.history-card').getBoundingClientRect();
              return p.querySelector('.content').getBoundingClientRect().bottom - 16 - last.bottom > next.height + 8;
            }).length,
          };
        });
        assert.deepEqual(errors, []);
        assert.equal(result.buckets, accounts.reduce((n, a) => n + a.paymentHistory.length / 3, 0));
        assert.deepEqual(result.ids, accounts.map((_, i) => `account-${i + 1}`));
        assert.equal(result.overflow, false);
        if (label === 'before') oldPages = result.pages;
        else {
          assert.equal(result.avoidableGaps, 0);
          assert.ok(result.pages <= oldPages);
          if (count === 42) {
            fs.mkdirSync('output/pdf', { recursive: true });
            await page.pdf({ path: 'output/pdf/pagination-synthetic-review.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
            await page.$('.history-card').then(async card => (await card.evaluateHandle(c => c.closest('.page'))).asElement().screenshot({ path: 'output/pdf/pagination-history-review.png' }));
          }
        }
        console.log(JSON.stringify({ count, label, ...result, ids: result.ids.length }));
        await page.close();
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
