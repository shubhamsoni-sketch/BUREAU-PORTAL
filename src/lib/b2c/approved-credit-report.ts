import { readFileSync } from 'fs';
import path from 'path';
import { renderHtmlPdf } from '@/lib/bureau/report-pdf';
import { adaptCibilV1Report } from '@/lib/score/cibil-v1-report-adapter';

export type ApprovedReportInput = {
  rawJson: unknown;
  reportId: string;
  fallbackName?: string | null;
  createdAt?: string | null;
};

type Row = Record<string, unknown>;
type Priority = { title: string; evidence: string; action: string; href?: string };
const labels: Record<string, string> = {
  '00': 'Other / unspecified', '01': 'Auto Loan', '03': 'Property Loan',
  '05': 'Personal Loan', '06': 'Consumer Loan', '07': 'Gold Loan',
  '08': 'Education Loan', '10': 'Credit Card', '13': 'Two Wheeler Loan',
  '17': 'Commercial Vehicle Loan', '32': 'Business Loan - General',
  '45': 'P2P Personal Loan', '50': 'Business Loan - Secured',
  '51': 'Business Loan - Unsecured', '69': 'Short Term Personal Loan',
};

const object = (value: unknown): Row => value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
const list = (value: unknown): Row[] => Array.isArray(value) ? value.map(object) : [];
const safe = (value: unknown): string => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const value = (input: unknown, fallback = 'Not reported'): string => String(input ?? '').trim() || fallback;
const number = (input: unknown): number | null => {
  if (input === null || input === undefined || String(input).trim() === '') return null;
  const parsed = Number(String(input).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
};
const money = (input: unknown): string => {
  const parsed = number(input);
  return parsed === null ? '-' : `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(parsed)}`;
};
const typeLabel = (input: unknown): string => {
  const code = String(input ?? '').trim().padStart(2, '0');
  return labels[code] || (code === '00' ? 'Not reported' : `Source type ${code}`);
};
function parsedDate(input: unknown): Date | null {
  const raw = String(input ?? '').trim();
  if (/^\d{8}$/.test(raw)) {
    const date = new Date(Date.UTC(Number(raw.slice(4)), Number(raw.slice(2, 4)) - 1, Number(raw.slice(0, 2))));
    return date.getUTCFullYear() === Number(raw.slice(4)) && date.getUTCMonth() + 1 === Number(raw.slice(2, 4)) && date.getUTCDate() === Number(raw.slice(0, 2)) ? date : null;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}
const dateText = (input: unknown): string => parsedDate(input)?.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) || value(input);
const monthText = (month: number): string => new Date(Date.UTC(Math.floor((month - 1) / 12), (month - 1) % 12, 1)).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthKey = (date: Date): number => date.getUTCFullYear() * 12 + date.getUTCMonth() + 1;

function sourceBody(raw: unknown): Row {
  const root = object(raw);
  const response = object(root.response);
  const data = object(root.data);
  const candidates = [
    object(object(root.raw).body),
    object(object(response.raw).body),
    object(object(data.raw).body),
    object(root.body),
    object(response.body),
    response,
    root,
  ];
  const direct = candidates.find((item) => Array.isArray(item.consumerCreditData));
  if (direct) return direct;
  const queue: unknown[] = [raw];
  const seen = new Set<unknown>();
  while (queue.length) {
    const next = queue.shift();
    if (!next || typeof next !== 'object' || seen.has(next)) continue;
    seen.add(next);
    const item = object(next);
    if (Array.isArray(item.consumerCreditData)) return item;
    for (const child of Object.values(item)) if (child && typeof child === 'object') queue.push(child);
  }
  return adaptCibilV1Report(raw) || {};
}

function history(account: Row): { code: string; month: string; key: number | null }[] {
  const raw = String(account.paymentHistory ?? '').replace(/\s/g, '');
  if (raw.length % 3) return [];
  const codes = raw.match(/.{3}/g) || [];
  const sourceDates = Array.isArray(account.paymentHistoryDates) ? account.paymentHistoryDates : [];
  if (sourceDates.length === codes.length && sourceDates.length) {
    const dates = sourceDates.map(parsedDate);
    if (dates.every((date): date is Date => date !== null)) {
      return codes.map((code, index) => ({ code, key: monthKey(dates[index]), month: monthText(monthKey(dates[index])) }));
    }
  }
  const start = parsedDate(account.paymentStartDate);
  const end = parsedDate(account.paymentEndDate);
  const dated = !!start && !!end && monthKey(start) - monthKey(end) + 1 === codes.length;
  return codes.map((code, index) => {
    const key = dated ? monthKey(start!) - index : null;
    return { code, key, month: key === null ? `#${index + 1}` : monthText(key) };
  });
}

function priorities(accounts: Row[], last12: number | null, reportDate: Date | null): Priority[] {
  const result: Priority[] = [];
  const overdue = accounts.map((account, index) => ({ account, index, amount: number(account.amountOverdue) || 0 })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount)[0];
  if (overdue) result.push({
    title: 'Verify reported overdue',
    evidence: `SOURCE: Account ${String(overdue.index + 1).padStart(2, '0')} / ${typeLabel(overdue.account.accountType)} reports ${money(overdue.amount)} overdue.`,
    action: 'ACTION: If due, resolve it with the lender; if paid or incorrect, request a correction with proof.',
    href: `#account-${overdue.index + 1}`,
  });
  const reportMonth = reportDate ? monthKey(reportDate) : null;
  const recent = accounts.flatMap((account, index) => history(account).filter((entry) => entry.key !== null && /^\d{3}$/.test(entry.code) && entry.code !== '000' && reportMonth !== null && entry.key >= reportMonth - 12 && entry.key < reportMonth).map((entry) => ({ ...entry, index }))).sort((a, b) => (b.key || 0) - (a.key || 0))[0];
  if (recent) result.push({
    title: 'Review a recent repayment marker',
    evidence: `SOURCE: Account ${String(recent.index + 1).padStart(2, '0')} reports ${recent.code} DPD for ${recent.month}.`,
    action: 'ACTION: Compare with statements; dispute an inaccurate entry with the reporting lender or bureau.',
    href: `#account-${recent.index + 1}`,
  });
  const usage = accounts.map((account, index) => {
    const limit = number(account.creditLimit), balance = number(account.currentBalance);
    return String(account.accountType ?? '').padStart(2, '0') === '10' && limit !== null && limit > 0 && balance !== null && balance >= 0 ? { index, limit, balance, ratio: balance / limit } : null;
  }).filter((item): item is NonNullable<typeof item> => !!item).sort((a, b) => b.ratio - a.ratio)[0];
  if (usage && usage.ratio >= 0.5) result.push({
    title: 'Review credit-card usage',
    evidence: `SOURCE: Account ${String(usage.index + 1).padStart(2, '0')} shows ${money(usage.balance)} used of ${money(usage.limit)} limit (${Math.round(usage.ratio * 100)}%).`,
    action: 'ACTION: If practical, reduce the balance and check the next reported update; this is not a score prediction.',
    href: `#account-${usage.index + 1}`,
  });
  if (last12 !== null && last12 >= 3) result.push({
    title: 'Review recent enquiries',
    evidence: `SOURCE: The bureau summary lists ${last12} enquiries in the past 12 months.`,
    action: 'ACTION: Match them to your applications; plan new applications deliberately. Enquiries are not rejections.',
    href: '#enquiries',
  });
  if (!result.length) {
    const older = accounts.flatMap((account, index) => history(account).filter((entry) => entry.key !== null && /^\d{3}$/.test(entry.code) && entry.code !== '000' && reportMonth !== null && entry.key < reportMonth - 12).map((entry) => ({ ...entry, index }))).sort((a, b) => (b.key || 0) - (a.key || 0))[0];
    if (older) result.push({ title: 'Check historical repayment details', evidence: `SOURCE: Account ${String(older.index + 1).padStart(2, '0')} shows ${older.code} DPD for ${older.month} (not in the latest 12 months).`, action: 'ACTION: Check its historical context; dispute it only if the entry is inaccurate.', href: `#account-${older.index + 1}` });
    else result.push({ title: 'Keep your repayment record steady', evidence: 'SOURCE: No reported overdue or dated recent numeric DPD was found in the available records.', action: 'ACTION: Keep paying on time; missing source fields do not prove there are no dues.' });
  }
  if (result.length < 3 && !result.some((item) => item.title === 'Review recent enquiries')) {
    result.push(last12 !== null ? { title: 'Plan your next application', evidence: `SOURCE: The bureau summary lists ${last12} enquiries in the past 12 months.`, action: 'ACTION: Check the entries and your current EMI commitments before applying.', href: '#enquiries' } : { title: 'Prepare for a lender review', evidence: 'SOURCE: A verified 12-month enquiry count is not available in this response.', action: 'ACTION: Review income, existing EMIs and documents before applying.' });
  }
  if (result.length < 3) result.push({ title: 'Maintain good credit habits', evidence: 'SOURCE: This is guidance, not a bureau-reported finding.', action: 'ACTION: Review new reports, keep payments timely and check card balances against known limits.' });
  return result.slice(0, 3);
}

const CSS = `<style>
@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#2f2037;font-family:Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.page{width:595pt;height:842pt;position:relative;page-break-after:always;overflow:hidden;background:#fff}.page:last-child{page-break-after:auto}.topline{height:7pt;background:linear-gradient(90deg,#43164b 80%,#e7b958 80%)}.header{position:absolute;top:23pt;left:42pt;right:42pt;height:53pt;border-bottom:1px solid #e8ddeb;display:flex;justify-content:space-between;align-items:flex-start}.logo{width:130pt;height:auto;max-height:43pt;object-fit:contain}.header-right{text-align:right;font-size:7.5pt;color:#695c70;line-height:13pt}.header-right b{font-size:8pt;color:#712c7b}.footer{position:absolute;bottom:29pt;left:42pt;right:42pt;border-top:1px solid #e7b958;padding-top:10pt;display:flex;justify-content:space-between;color:#695c70;font-size:7.4pt}.content{position:absolute;top:99pt;left:42pt;right:42pt;bottom:55pt}h1,h2,h3,p{margin:0}h1{font: bold 22pt Georgia,serif;color:#43164b;margin:0 0 8pt}h2{font:bold 13pt Georgia,serif;color:#43164b;margin:0 0 12pt}h3{font-size:9pt;color:#43164b;margin:0 0 5pt}.sub{font-size:8.5pt;color:#695c70}.panel{border-radius:10pt;background:#f5edf7;padding:14pt}.cream{background:#fff9ed}.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8pt}.grid2{display:grid;grid-template-columns:repeat(2,1fr);gap:12pt}.metric{background:white;border:1px solid #e8ddeb;border-radius:9pt;padding:12pt;min-height:58pt}.metric small,.card small{display:block;font-size:7.2pt;color:#712c7b;font-weight:bold;letter-spacing:.3pt}.metric strong{display:block;font-size:13pt;color:#43164b;margin-top:13pt}.card{border:1px solid #e8ddeb;border-radius:9pt;background:#fff;padding:11pt}.card strong{font-size:11pt;color:#43164b}.card p{font-size:8pt;line-height:1.4;color:#695c70;margin-top:7pt}.score{display:flex;gap:22pt;align-items:center;height:185pt}.dial{width:152pt;height:152pt;border:11pt solid #e2d2e6;border-top-color:#e7b958;border-radius:50%;text-align:center;padding-top:27pt;flex-shrink:0}.dial b{display:block;font-size:31pt;color:#43164b}.dial span{display:block;font-size:8pt;color:#695c70}.band{display:inline-block;margin-top:5pt;padding:4pt 12pt;background:#fff1d3;border-radius:14pt;color:#43164b;font-weight:bold;font-size:8pt}.score-metrics{display:grid;grid-template-columns:repeat(2,136pt);gap:12pt}.rule{border-left:4pt solid #e7b958}.priority{display:flex;gap:12pt;align-items:center;min-height:75pt;margin-bottom:7pt;padding:11pt 13pt;border:1px solid #e8ddeb;border-radius:9pt;color:inherit;text-decoration:none}.priority .num{display:grid;place-items:center;width:32pt;height:32pt;background:#f5edf7;border-radius:50%;flex-shrink:0;color:#43164b;font-weight:bold;font-size:9pt}.priority .copy{flex:1}.priority b{font-size:9.2pt;color:#43164b}.priority p{font-size:7.6pt;line-height:1.35;margin-top:4pt}.priority em{font-style:normal;color:#712c7b;font-size:7pt;font-weight:bold}.table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7.1pt}.table th{height:23pt;background:#43164b;color:#fff;text-align:left;padding:5pt}.table td{height:13.5pt;border-bottom:.3pt solid #e8ddeb;padding:3pt 5pt;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.table tr:nth-child(even) td{background:#faf7fb}.table a{color:#43164b;text-decoration:none;font-weight:bold}.note{font-size:8pt;line-height:1.4;padding:11pt;border-radius:8pt;background:#fff9ed}.history-card{border:1px solid #e8ddeb;border-radius:6pt;padding:8pt 10pt;margin-bottom:5pt;break-inside:avoid}.history-card header{display:flex;justify-content:space-between;font-size:8pt;font-weight:bold;color:#43164b}.history-card .meta{font-size:7pt;color:#695c70;margin:6pt 0}.buckets{display:grid;grid-template-columns:repeat(12,1fr);gap:3pt}.bucket{text-align:center}.bucket small{font-size:5.7pt;color:#695c70}.bucket b{display:block;background:#edf7ee;border-radius:3pt;font-size:7pt;padding:3pt 0;color:#43164b}.bucket b.unknown{background:#f0edf2}.bucket b.dpd{background:#fff0de}.habits{display:grid;grid-template-columns:repeat(2,1fr);gap:12pt}.habit{height:137pt;border:1px solid #e8ddeb;border-top:3pt solid #712c7b;border-radius:9pt;padding:13pt}.habit.gold{border-top-color:#e7b958}.habit b{display:block;color:#43164b;font-size:10pt;margin-bottom:12pt}.habit p{font-size:8.4pt;line-height:1.5;color:#695c70}.empty{padding:24pt;background:#f5edf7;border-radius:12pt}.empty b{font: bold 17pt Georgia,serif;color:#43164b}.empty p{font-size:8.8pt;line-height:1.5;margin-top:14pt;color:#695c70}
.account-table td{white-space:normal;overflow-wrap:anywhere;line-height:10pt;height:auto;padding:4pt 5pt}.account-table+ .note{margin-top:12pt}</style>`;

export function generateApprovedCreditReportHtml(input: ApprovedReportInput): string {
  const body = sourceBody(input.rawJson);
  const isV1 = body.sourceFormat === 'cibil_v1';
  const historyExplanation = isV1
    ? 'The next pages show every available monthly payment bucket. V1 numeric codes are zero-padded to three characters for display; XXX is not zero DPD.'
    : 'The next pages show every available monthly payment bucket. 000, XXX and numeric DPD codes remain as supplied; XXX is not zero DPD.';
  const sourceExplanation = isV1
    ? 'Account amounts and dates follow the saved source. V1 numeric payment codes are zero-padded for display. Score bands and next steps are CreditTrust presentation.'
    : 'Account values, dates and payment codes are reproduced from the saved source. Score bands, explanations and next steps are CreditTrust presentation.';
  const credit = list(body.consumerCreditData)[0] || {};
  const summary = object(body.consumerSummaryData);
  const accounts = list(credit.accounts);
  const enquiries = list(credit.enquiries);
  const names = list(credit.names)[0] || {};
  const scores = list(credit.scores)[0] || {};
  const reportDate = parsedDate(object(credit.tuefHeader).dateProcessed);
  const score = number(scores.score);
  const band = score !== null && score >= 300 && score <= 900 ? score >= 750 ? 'Excellent' : score >= 700 ? 'Good' : score >= 650 ? 'Fair' : score >= 600 ? 'Weak' : 'Poor' : 'Not available';
  const name = value(names.name, input.fallbackName || 'Report holder not supplied');
  const pan = list(credit.ids).find((id) => id.idType === '01')?.idNumber;
  const mobile = list(credit.telephones).find((phone) => phone.telephoneType === '01')?.telephoneNumber;
  const last12 = number(object(summary.inquirySummary).inquiryPast12Months);
  const reportedBalances = accounts.map((account) => number(account.currentBalance)).filter((item): item is number => item !== null);
  const reportedOverdues = accounts.map((account) => number(account.amountOverdue)).filter((item): item is number => item !== null);
  const totalBalance = reportedBalances.length ? reportedBalances.reduce((a, b) => a + b, 0) : null;
  const totalOverdue = reportedOverdues.length ? reportedOverdues.reduce((a, b) => a + b, 0) : null;
  const overdueAccounts = accounts.filter((account) => (number(account.amountOverdue) || 0) > 0);
  const logo = `data:image/png;base64,${readFileSync(path.join(process.cwd(), 'public/assets/brand-preview/credittrust-loop-gradient-concept.png')).toString('base64')}`;
  const pages: { section: string; content: string }[] = [];
  const metric = (label: string, amount: string) => `<div class="metric"><small>${safe(label)}</small><strong>${safe(amount)}</strong></div>`;
  const noRecord = !accounts.length && !enquiries.length;
  if (noRecord) {
    pages.push({ section: 'Your credit picture', content: `<h1>Your credit report</h1><p class="sub">${safe(name)} | Report date: ${safe(dateText(object(credit.tuefHeader).dateProcessed))}</p><p class="sub" style="margin-top:7pt">DOB ${safe(dateText(names.birthDate))} | PAN ${safe(pan)} | Mobile ${safe(mobile)}</p><div class="panel score" style="margin-top:25pt"> <div class="dial"><b>${score === null ? '--' : safe(score)}</b><span>${band === 'Not available' ? 'Source value, no band' : '300-900 score'}</span></div><div class="score-metrics">${metric('CREDIT ACCOUNTS','0')}${metric('ENQUIRIES','0')}${metric('REPORTED BALANCE','Not reported')}${metric('REPORTED OVERDUE','Not reported')}</div></div><h2 style="margin-top:27pt">What this response shows</h2><div class="grid3"><div class="card"><small>01</small><strong>No credit accounts found</strong><p>No account records are included in the supplied bureau response.</p></div><div class="card"><small>02</small><strong>No enquiries found</strong><p>No enquiry records are included in the supplied bureau response.</p></div><div class="card"><small>03</small><strong>Source score: ${score === null ? 'Not reported' : safe(score)}</strong><p>No account history is available here. A value outside 300-900 has no display band.</p></div></div><div class="note" style="margin-top:27pt"><b>WHAT THIS DOES NOT MEAN</b><p>No records in this response do not prove that you have never used credit, that all dues are paid, or that a lender will approve an application.</p></div><div class="note" style="margin-top:14pt;background:#fff"><b>IF YOU EXPECTED RECORDS</b><p>Verify the request details and original bureau response. If an expected account is missing, check with the reporting lender.</p></div>` });
  } else {
    const accountPages = [accounts];
    const enquiryPages = Array.from({ length: Math.max(1, Math.ceil(enquiries.length / 18)) }, (_, i) => enquiries.slice(i * 18, (i + 1) * 18));
    const historyPages: Array<Array<{ account: Row; index: number }>> = [];
    let group: Array<{ account: Row; index: number }> = [], remaining = 555;
    accounts.forEach((account, index) => {
      const height = 40 + Math.max(1, Math.ceil(history(account).length / 12)) * 25;
      if (group.length && height > remaining) { historyPages.push(group); group = []; remaining = 555; }
      group.push({ account, index }); remaining -= height;
    });
    if (group.length) historyPages.push(group);
    const recentStart = reportDate ? monthKey(reportDate) - 12 : null;
    const dpd = accounts.flatMap((account, index) => history(account).filter((entry) => entry.key !== null && /^\d{3}$/.test(entry.code) && entry.code !== '000').map((entry) => ({ ...entry, index })));
    const recentDpd = dpd.filter((entry) => recentStart !== null && entry.key! >= recentStart && entry.key! < monthKey(reportDate!));
    const olderDpd = dpd.filter((entry) => recentStart !== null && entry.key! < recentStart);
    const latest = recentDpd.sort((a, b) => b.key! - a.key!)[0];
    const firstOverdue = overdueAccounts.map((account) => ({ account, index: accounts.indexOf(account), amount: number(account.amountOverdue) || 0 })).sort((a, b) => b.amount - a.amount)[0];
    pages.push({ section: 'Your credit picture', content: `<h1>Your credit report</h1><p class="sub">${safe(name)} | Report date: ${safe(dateText(object(credit.tuefHeader).dateProcessed))}</p><p class="sub" style="margin-top:7pt">DOB ${safe(dateText(names.birthDate))} | PAN ${safe(pan)} | Mobile ${safe(mobile)}</p><div class="panel score" style="margin-top:17pt"><div><small>BUREAU SCORE</small><div class="dial"><b>${score === null ? 'N/A' : safe(score)}</b><span>/ 900</span><span class="band">${safe(band)}</span></div><small>Score date: ${safe(dateText(scores.scoreDate))}</small></div><div class="score-metrics">${metric('TRADELINES',String(accounts.length))}${metric('ENQUIRIES',String(enquiries.length))}${metric('REPORTED BALANCE',money(totalBalance))}${metric('REPORTED OVERDUE',money(totalOverdue))}</div></div><p class="sub" style="margin-top:10pt">${safe(band)} is a CreditTrust display band; the numeric score comes from the saved source.</p><h2 style="margin-top:23pt">Your report in 30 seconds</h2><div class="grid3"><div class="card"><small>SCORE CONTEXT</small><strong>${safe(band)} band</strong><p>CreditTrust's display label for the source score; not a loan decision.</p></div><div class="card"><small>PAYMENT SIGNAL</small><strong>${overdueAccounts.length ? `${overdueAccounts.length} to check` : totalOverdue === null ? 'Not reported' : 'No overdue'}</strong><p>${overdueAccounts.length ? `${money(totalOverdue)} reported overdue; verify with the lender.` : totalOverdue === null ? 'Account-level overdue amounts were not supplied.' : 'No overdue amount is reported in the available records.'}</p></div><div class="card"><small>APPLICATION SIGNAL</small><strong>${last12 === null ? `${enquiries.length} entries` : `${last12} in 12 months`}</strong><p>Enquiries are credit-information requests, not rejections.</p></div></div><div class="grid2" style="margin-top:16pt"><div class="card"><strong>01 &nbsp; Read the monthly history</strong><p>${safe(historyExplanation)}</p></div><div class="card"><strong>02 &nbsp; Read account status</strong><p>${accounts.filter((account) => account.dateClosed).length} accounts have a source closure date. The others are Not disclosed, not automatically Active.</p></div></div><div class="note" style="margin-top:17pt"><b>SOURCE DATA VS CREDITTRUST GUIDANCE</b><p>${safe(sourceExplanation)}</p></div>` });
    const selected = priorities(accounts, last12, reportDate);
    pages.push({ section: 'Your credit readiness plan', content: `<h1>Your credit priorities</h1><p class="sub">Report-based observations and practical next actions. Source records begin on the next page.</p><div class="panel cream rule" style="margin-top:24pt;height:96pt"><small>FIRST THING TO CHECK</small><h3 style="font-size:16pt;margin-top:12pt">${firstOverdue ? `${money(firstOverdue.amount)} reported overdue` : totalOverdue === null ? 'Overdue amount not reported' : 'No overdue amount reported'}</h3><p style="font-size:8pt">${firstOverdue ? `Account ${String(firstOverdue.index + 1).padStart(2, '0')} / ${safe(typeLabel(firstOverdue.account.accountType))}. Match it to your own statements.` : totalOverdue === null ? 'Check lender statements; missing source values are not zero.' : 'Keep checking future reports and maintain timely payments.'}</p>${firstOverdue ? `<a href="#account-${firstOverdue.index + 1}" style="font-size:7pt;color:#712c7b">OPEN ACCOUNT HISTORY &gt;</a>` : ''}</div><h2 style="margin-top:19pt">Repayment history, by time</h2><p class="sub">${recentStart === null ? 'Recency cannot be assessed without a source report date.' : `Latest 12 completed months before this report: ${monthText(recentStart)} to ${monthText(monthKey(reportDate!) - 1)}`}</p><div class="grid2" style="margin-top:11pt"><div class="card" style="height:104pt;border-left:3pt solid #e7b958"><small>RECENT MONTHS</small><strong style="font-size:22pt">${recentDpd.length}</strong><p>${latest ? `Latest numeric marker: ${latest.month} on Account ${String(latest.index + 1).padStart(2, '0')}.` : 'No numeric DPD marker in available recent months.'}</p></div><div class="card" style="height:104pt;border-left:3pt solid #712c7b"><small>OLDER MONTHS</small><strong style="font-size:22pt">${olderDpd.length}</strong><p>Historical numeric markers remain visible, but are not recent-month entries.</p></div></div><p class="sub" style="margin-top:8pt">Counts are dated monthly source entries, not accounts. XXX is excluded, not treated as zero DPD.</p><h2 style="margin-top:20pt">What to focus on next</h2>${selected.map((item, index) => `<${item.href ? `a href="${item.href}"` : 'div'} class="priority"><div class="num">${String(index + 1).padStart(2, '0')}</div><div class="copy"><b>${safe(item.title)}</b><p style="color:#695c70">${safe(item.evidence)}</p><p>${safe(item.action)}</p></div>${item.href ? '<em>VIEW SOURCE &gt;</em>' : ''}</${item.href ? 'a' : 'div'}>`).join('')}<div class="note" style="margin-top:12pt;background:#f5edf7">This page is CreditTrust guidance, not a bureau field. This report does not promise score improvement or loan approval.</div>` });
    accountPages.forEach((group, pageIndex) => pages.push({ section: 'All credit accounts', content: `<h1>Credit accounts</h1><p class="sub">${accounts.length} source entries | Table ${pageIndex + 1} of ${accountPages.length}. Select a row for its repayment history.</p><table class="table account-table" style="margin-top:16pt"><colgroup><col style="width:25pt"><col style="width:115pt"><col style="width:135pt"><col style="width:80pt"><col style="width:75pt"><col style="width:81pt"></colgroup><thead><tr><th>#</th><th>LOAN TYPE</th><th>LENDER</th><th>BALANCE</th><th>OVERDUE</th><th>STATUS</th></tr></thead><tbody>${group.map((account, offset) => { const index = offset; return `<tr><td>${index + 1}</td><td><a href="#account-${index + 1}">${safe(typeLabel(account.accountType))}</a></td><td>${safe(value(account.memberShortName, 'Not disclosed'))}</td><td>${safe(money(account.currentBalance))}</td><td>${safe(money(account.amountOverdue))}</td><td>${account.dateClosed ? 'Closed' : 'Not disclosed'}</td></tr>`; }).join('')}</tbody></table>${!group.length ? `<div class="empty" style="margin-top:25pt"><b>No credit accounts found</b><p>The supplied response has no account records to list. This does not prove all dues are zero.</p></div>` : ''}<div class="note" style="position:absolute;bottom:30pt;left:0;right:0">A dash means no usable source amount was supplied. Closed requires a source closure date; Not disclosed does not mean active.</div>` }));
    historyPages.forEach((group, pageIndex) => pages.push({ section: 'Account repayment history', content: `<h1>Repayment history</h1><p class="sub">All source buckets for accounts on this page (${pageIndex + 1} of ${historyPages.length}). Newest month first.</p><div class="note" style="margin:14pt 0 9pt;background:#f5edf7">000: no days past due shown &nbsp;&nbsp; XXX: source marker, not zero DPD &nbsp;&nbsp; STD: source status marker</div>${group.map(({ account, index }) => `<div class="history-card" id="account-${index + 1}"><header><span>${String(index + 1).padStart(2, '0')} &nbsp; ${safe(typeLabel(account.accountType))}</span><span>${safe(value(account.memberShortName, 'Lender not disclosed'))} | Balance ${safe(money(account.currentBalance))}</span></header><div class="meta">${safe(dateText(account.paymentStartDate))} to ${safe(dateText(account.paymentEndDate))} | ${history(account).length} buckets</div>${history(account).length ? `<div class="buckets">${history(account).map((entry) => `<div class="bucket"><small>${safe(entry.month)}</small><b class="${entry.code === 'XXX' ? 'unknown' : entry.code === '000' ? '' : 'dpd'}">${safe(entry.code)}</b></div>`).join('')}</div>` : '<div class="meta">No source history</div>'}</div>`).join('')}` }));
    enquiryPages.forEach((group, pageIndex) => pages.push({ section: 'Enquiry details', content: `<div id="enquiries"><h1>Enquiries</h1><p class="sub">Credit-information requests, not loan approvals | Page ${pageIndex + 1} of ${enquiryPages.length}</p><div class="grid3" style="margin-top:16pt">${metric('SOURCE ENTRIES',String(enquiries.length))}${metric('SOURCE 12-MONTH COUNT',last12 === null ? 'Not reported' : String(last12))}${metric('FIRST ENTRY',dateText(enquiries[0]?.enquiryDate))}</div><table class="table" style="margin-top:18pt"><colgroup><col style="width:25pt"><col style="width:80pt"><col style="width:149pt"><col style="width:148pt"><col style="width:109pt"></colgroup><thead><tr><th>#</th><th>DATE</th><th>PURPOSE / TYPE</th><th>LENDER</th><th>AMOUNT</th></tr></thead><tbody>${group.map((entry, offset) => `<tr><td>${pageIndex * 18 + offset + 1}</td><td>${safe(dateText(entry.enquiryDate))}</td><td><b>${safe(typeLabel(entry.enquiryPurpose))}</b></td><td>${safe(value(entry.memberShortName,'Not disclosed'))}</td><td>${safe(money(entry.enquiryAmount))}</td></tr>`).join('')}</tbody></table>${!group.length ? `<div class="empty" style="margin-top:25pt"><b>No enquiries found</b><p>The supplied response has no enquiry entries to list. This does not imply that every application was approved.</p></div>` : ''}${pageIndex === enquiryPages.length - 1 ? `<h2 style="margin-top:22pt">How to read enquiries</h2><div class="card"><strong>An enquiry is not a decision</strong><p>It records access to credit information; it does not prove approval or rejection.</p></div><div class="card" style="margin-top:7pt"><strong>Amount is not a loan disbursal</strong><p>The amount shown is the source enquiry amount, not a sanctioned or paid loan.</p></div><div class="card" style="margin-top:7pt"><strong>Check unfamiliar entries</strong><p>Compare dates and purposes with applications you made. Ask the reporting institution if an entry is unfamiliar.</p></div>` : ''}</div>` }));
    const habits = [
      ['Pay on time', 'Pay card bills and EMIs by the due date. Address missed dues promptly.'],
      ['Apply only when needed', 'Compare options before submitting multiple credit applications.'],
      ['Keep card usage low', 'Keep usage comfortably below your available card limit where practical.'],
      ['Let credit mix grow naturally', 'Do not borrow solely to improve your mix.'],
      ['Value positive history', 'Consider fees and your needs before closing a well-managed older account.'],
      ['Review and correct errors', 'Check balances, payment markers and unfamiliar entries; raise inaccuracies with proof.'],
    ];
    pages.push({ section: 'Healthy credit habits', content: `<h1>Healthy credit habits</h1><p class="sub">Simple practices to support a stronger credit profile over time.</p><div class="panel" style="margin-top:24pt;height:63pt"><h3>Small habits. Long-term impact.</h3><p class="sub">No single tip guarantees a score change or loan approval.</p></div><div class="habits" style="margin-top:21pt">${habits.map(([title, description], index) => `<div class="habit ${index % 2 ? 'gold' : ''}"><b>${String(index + 1).padStart(2, '0')} &nbsp; ${safe(title)}</b><p>${safe(description)}</p></div>`).join('')}</div><div class="note" style="margin-top:22pt">These are general habits, not personalised score predictions. <a href="https://www.cibil.com/freecibilscore">CIBIL score factors</a></div>` });
  }
  return `<!doctype html><html><head><meta charset="utf-8">${CSS}</head><body>${pages.map((page, index) => `<section class="page"><div class="topline"></div><div class="header"><img class="logo" src="${logo}" alt="CreditTrust"><div class="header-right"><b>PRIVATE CREDIT REPORT</b><br>${safe(page.section.toUpperCase())}</div></div><main class="content">${page.content}</main><div class="footer"><span>CreditTrust | Generated from saved source response</span><span>Page ${index + 1} of ${pages.length}</span></div></section>`).join('')}<script>
// Measure real rendered rows, reserving the note and footer on every continuation page.
for (const original of Array.from(document.querySelectorAll('.account-table'))) {
  let page = original.closest('.page');
  let table = original;
  while (true) {
    const rows = Array.from(table.tBodies[0].rows);
    const limit = page.querySelector('.note').getBoundingClientRect().top - 16;
    const overflow = rows.findIndex(row => row.getBoundingClientRect().bottom > limit);
    if (overflow < 0) break;
    if (overflow === 0) throw new Error('An account row is too large for one report page.');
    const next = page.cloneNode(true);
    const nextTable = next.querySelector('.account-table');
    nextTable.tBodies[0].replaceChildren();
    rows.slice(overflow).forEach(row => nextTable.tBodies[0].appendChild(row));
    page.after(next);
    page = next;
    table = nextTable;
  }
}
// History height includes wrapped headings, month labels, padding and all bucket rows.
for (const original of Array.from(document.querySelectorAll('.page')).filter(page => page.querySelector('.history-card'))) {
  let page = original;
  while (true) {
    const cards = Array.from(page.querySelectorAll('.history-card'));
    const limit = page.querySelector('.content').getBoundingClientRect().bottom - 16;
    const overflow = cards.findIndex(card => card.getBoundingClientRect().bottom > limit);
    if (overflow < 0) break;
    const next = page.cloneNode(true);
    next.querySelectorAll('.history-card').forEach(card => card.remove());
    page.after(next);
    const target = next.querySelector('.content');
    if (overflow === 0) {
      const card = cards[0];
      const buckets = Array.from(card.querySelectorAll('.bucket'));
      const cut = buckets.findIndex(bucket => bucket.getBoundingClientRect().bottom > limit - 16);
      if (cut <= 0) throw new Error('Repayment history heading cannot fit on a report page.');
      const continuation = card.cloneNode(true);
      continuation.removeAttribute('id');
      continuation.querySelector('.buckets').replaceChildren();
      continuation.querySelector('header span').append(' (continued)');
      buckets.slice(cut).forEach(bucket => continuation.querySelector('.buckets').appendChild(bucket));
      target.appendChild(continuation);
      cards.slice(1).forEach(card => target.appendChild(card));
    } else cards.slice(overflow).forEach(card => target.appendChild(card));
    page = next;
  }
}
const historySheets = Array.from(document.querySelectorAll('.page')).filter(page => page.querySelector('.history-card'));
historySheets.forEach((page, index) => {
  page.querySelector('.content > .sub').textContent = 'All source buckets for accounts on this page (' + (index + 1) + ' of ' + historySheets.length + '). Newest month first.';
});
const accountTables = Array.from(document.querySelectorAll('.account-table'));
accountTables.forEach((table, index) => {
  const label = table.previousElementSibling;
  label.textContent = label.textContent.replace(/Table [0-9]+ of [0-9]+/, 'Table ' + (index + 1) + ' of ' + accountTables.length);
});
const reportPages = Array.from(document.querySelectorAll('.page'));
reportPages.forEach((page, index) => {
  page.querySelector('.footer span:last-child').textContent = 'Page ' + (index + 1) + ' of ' + reportPages.length;
});
</script></body></html>`;
}

export async function renderApprovedCreditReportPdf(input: ApprovedReportInput): Promise<Buffer> {
  return renderHtmlPdf(generateApprovedCreditReportHtml(input), { format: 'A4', scale: 1, fullBleed: true });
}
