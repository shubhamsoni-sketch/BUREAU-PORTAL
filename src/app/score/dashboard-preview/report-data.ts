import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildCreditIntelligence } from '@/lib/credit-intelligence/analytics';

type SourceAccount = Record<string, unknown>;
type SourceEnquiry = Record<string, unknown>;

export type DashboardReport = {
  name: string;
  score: number | null;
  scoreDate: string | null;
  reportDate: string;
  totalAccounts: number;
  closedAccounts: number;
  withoutClosureDate: number;
  overdueAccounts: number;
  totalBalance: number;
  overdueBalance: number;
  totalEnquiries: number;
  last12MonthEnquiries: number | null;
  accounts: Array<{
    id: string;
    lender: string;
    product: string;
    balance: number | null;
    limit: number | null;
    overdue: number | null;
    reportedAt: string | null;
    openedAt: string | null;
    status: 'Closed' | 'Not disclosed';
    paymentHistory: string[];
    negativeFlags: string[];
  }>;
  enquiries: Array<{
    id: string;
    lender: string;
    purpose: string;
    purposeCode: string | null;
    amount: number | null;
    date: string | null;
  }>;
  insights: Array<{ id: string; title: string; detail: string; tone: string }>;
  actionPlan: string[];
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function list(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(record) : [];
}

function presentNumber(value: unknown): number | null {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(String(value).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function sourceDate(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (/^\d{8}$/.test(raw)) return `${raw.slice(4)}-${raw.slice(2, 4)}-${raw.slice(0, 2)}`;
  return raw || null;
}

// Labels for codes present in the saved report, checked against the bureau code directory.
const creditTypeLabels: Record<string, string> = {
  '00': 'Other / unspecified',
  '03': 'Property Loan',
  '05': 'Personal Loan',
  '06': 'Consumer Loan',
  '07': 'Gold Loan',
  '08': 'Education Loan',
  '10': 'Credit Card',
  '13': 'Two Wheeler Loan',
  '17': 'Commercial Vehicle Loan',
  '69': 'Short Term Personal Loan',
};

function sourceCode(value: unknown): string | null {
  const code = String(value ?? '').trim();
  return code ? code.padStart(2, '0') : null;
}

function creditTypeLabel(value: unknown): string {
  const code = sourceCode(value);
  return code ? creditTypeLabels[code] || `Unmapped type (${code})` : 'Not reported';
}

export async function loadLocalDashboardReport(): Promise<DashboardReport> {
  const file = process.env.CREDITTRUST_SCORE_LOCAL_REPORT_FILE;
  if (!file || !path.isAbsolute(file)) throw new Error('A local absolute report file is required for the development dashboard');
  const snapshot = record(JSON.parse(await readFile(file, 'utf8')));
  return buildDashboardReport(snapshot);
}

export function buildDashboardReport(snapshot: Record<string, unknown>): DashboardReport {
  const body = record(snapshot.response);
  const credit = list(body.consumerCreditData)[0] || {};
  const scoreSource = list(credit.scores)[0] || {};
  const sourceAccounts = list(credit.accounts) as SourceAccount[];
  const sourceEnquiries = list(credit.enquiries) as SourceEnquiry[];
  const summary = record(body.consumerSummaryData);
  const inquirySummary = record(summary.inquirySummary);
  const reportDate = String(snapshot.reportDate || '');
  if (!reportDate) throw new Error('The report snapshot is incomplete');
  const intelligence = buildCreditIntelligence({ raw: { body } }, { fullName: String(snapshot.name || ''), createdAt: reportDate });

  const accounts = intelligence.accounts.map((account, index) => {
    const source = sourceAccounts[index] || {};
    return {
      id: `account-${index + 1}`,
      lender: account.lender || 'Lender not disclosed',
      product: creditTypeLabel(source.accountType),
      balance: presentNumber(source.currentBalance),
      limit: presentNumber(source.creditLimit),
      overdue: presentNumber(source.amountOverdue),
      reportedAt: account.reportedAt,
      openedAt: account.openedAt,
      status: source.dateClosed || source.closedDate ? 'Closed' as const : 'Not disclosed' as const,
      paymentHistory: account.paymentHistory,
      negativeFlags: account.negativeFlags,
    };
  });

  const enquiries = intelligence.enquiries.map((enquiry, index) => ({
    id: `enquiry-${index + 1}`,
    lender: enquiry.lender || 'Lender not disclosed',
    purpose: creditTypeLabel(sourceEnquiries[index]?.enquiryPurpose),
    purposeCode: sourceCode(sourceEnquiries[index]?.enquiryPurpose),
    amount: presentNumber(sourceEnquiries[index]?.enquiryAmount),
    date: enquiry.date,
  }));

  const name = String(snapshot.name || 'CreditTrust customer').trim();
  const closedAccounts = accounts.filter((account) => account.status === 'Closed').length;
  return {
    name,
    score: presentNumber(scoreSource.score),
    scoreDate: sourceDate(scoreSource.scoreDate),
    reportDate,
    totalAccounts: accounts.length,
    closedAccounts,
    withoutClosureDate: accounts.length - closedAccounts,
    overdueAccounts: accounts.filter((account) => (account.overdue ?? 0) > 0).length,
    totalBalance: intelligence.totals.currentBalance,
    overdueBalance: intelligence.totals.overdueBalance,
    totalEnquiries: enquiries.length,
    last12MonthEnquiries: presentNumber(inquirySummary.inquiryPast12Months),
    accounts,
    enquiries,
    insights: intelligence.insights,
    actionPlan: intelligence.actionPlan,
  };
}
