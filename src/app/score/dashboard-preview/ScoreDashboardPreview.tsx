'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ChevronDown,
  CreditCard, Download, FileText, Headphones, Home, Info, Layers3,
  LogOut, Search, ShieldCheck, Target, TrendingUp, UserRound, Wallet,
} from 'lucide-react';
import type { DashboardReport } from './report-data';
import { PreviewReport, readPreviewReports } from './preview-store';
import styles from './dashboard.module.css';

type Tab = 'overview' | 'reports' | 'accounts' | 'enquiries' | 'plan';
type AccountFilter = 'all' | 'closed' | 'not-disclosed' | 'attention';

const nav = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'reports', label: 'My Reports', icon: FileText },
  { id: 'accounts', label: 'Credit Accounts', icon: CreditCard },
  { id: 'enquiries', label: 'Enquiries', icon: Search },
  { id: 'plan', label: 'Action Plan', icon: Target },
] as const;

function currency(value: number | null | undefined) {
  return value === null || value === undefined ? 'Not reported' : `₹${value.toLocaleString('en-IN')}`;
}

function displayDate(value: string | null | undefined) {
  if (!value) return 'Not reported';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Not reported'
    : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(parsed);
}

function scoreBand(score: number | null) {
  if (score === null || score < 300) return 'Not available';
  if (score >= 750) return 'Excellent';
  if (score >= 700) return 'Good';
  if (score >= 650) return 'Fair';
  if (score >= 600) return 'Weak';
  return 'Poor';
}

function PanelTitle({ icon: Icon, title, sub }: { icon: typeof FileText; title: string; sub?: string }) {
  return <div className={styles.panelTitle}><span className={styles.panelIcon}><Icon size={18} /></span><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></div>;
}

export default function ScoreDashboardPreview({ report, live = false, history, requestId = '' }: { report: DashboardReport; live?: boolean; history?: PreviewReport[]; requestId?: string }) {
  const [tabAuthorized, setTabAuthorized] = useState(!live);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      if (live) {
        const response = await fetch('/api/score/logout', { method: 'POST' });
        if (!response.ok) throw new Error('Logout failed. Please try again.');
      }
      sessionStorage.removeItem('ct_score_tab_verified');
      window.location.replace('/score');
    } catch {
      setLogoutError('Logout failed. Please try again.');
      setLoggingOut(false);
    }
  }
  const [tab, setTab] = useState<Tab>('overview');
  const [reports, setReports] = useState<PreviewReport[]>([]);
  const [filter, setFilter] = useState<AccountFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedAccount, setSelectedAccount] = useState(report.accounts[0]?.id || '');
  const accountDetailRef = useRef<HTMLElement>(null);
  const [completed, setCompleted] = useState<number[]>([]);

  useEffect(() => {
    if (live && !sessionStorage.getItem('ct_score_tab_verified')) void logout();
    else setTabAuthorized(true);
  }, [live]);

  useEffect(() => setReports(live ? history || [] : readPreviewReports()), [live, history]);

  function selectTab(next: Tab) {
    setTab(next);
    document.querySelector(`.${styles.scrollArea}`)?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function selectAccount(id: string) {
    setSelectedAccount(id);
    if (window.matchMedia('(max-width: 900px)').matches) {
      requestAnimationFrame(() => accountDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  const shownAccounts = report.accounts.filter((account) => {
    if (filter === 'closed' && account.status !== 'Closed') return false;
    if (filter === 'not-disclosed' && account.status !== 'Not disclosed') return false;
    if (filter === 'attention' && !((account.overdue ?? 0) > 0 || account.negativeFlags.length)) return false;
    return `${account.lender} ${account.product}`.toLowerCase().includes(search.toLowerCase());
  });
  const selected = shownAccounts.find((account) => account.id === selectedAccount) || shownAccounts[0];
  const recentMonths = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(report.reportDate);
    date.setDate(1);
    date.setMonth(date.getMonth() - 11 + index);
    const key = date.toISOString().slice(0, 7);
    return {
      key,
      label: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(date),
      count: report.enquiries.filter((entry) => entry.date?.startsWith(key)).length,
    };
  });
  const latestLocal = reports[0];
  const firstName = report.name.split(/\s+/)[0];

  if (!tabAuthorized) return <main aria-live="polite">Returning to sign in...</main>;

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar} aria-label="Customer navigation">
        <div className={styles.sidebarHead}>
          <a href="/score" aria-label="CreditTrust score home"><Image src="/assets/brand-preview/credittrust-loop-gradient-concept.png" alt="CreditTrust" width={2172} height={724} priority /></a>
          <span>YOUR CREDIT SPACE</span>
        </div>
        <nav className={styles.desktopNav}>
          {nav.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? styles.activeNav : ''} type="button" onClick={() => selectTab(id)}><Icon size={18} />{label}</button>)}
          <a href="mailto:support@credittrust.in?subject=Score%20dashboard%20support"><Headphones size={18} />Help</a>
        </nav>
        <p className={styles.sidebarFoot}><ShieldCheck size={15} /> {live ? 'Your saved report' : 'Local report test'}</p>
      </aside>

      <div className={styles.main}>
        <header className={styles.header}>
          <a className={styles.mobileLogo} href="/score" aria-label="CreditTrust score home"><Image src="/assets/brand-preview/credittrust-loop-gradient-concept.png" alt="CreditTrust" width={2172} height={724} priority /></a>
          <div className={styles.headerGreeting}><strong>Hi, {firstName}</strong><span><CalendarDays size={14} /> Report dated {displayDate(report.reportDate)}</span></div>
          <button className={styles.logout} type="button" disabled={loggingOut} onClick={logout}><LogOut size={16} />{loggingOut ? 'Logging out...' : 'Logout'}</button><span className={styles.profile}><UserRound size={18} /><span>{report.name}</span></span>
        </header>

        <div className={styles.scrollArea}>
          <div className={styles.content}>{logoutError && <p role="alert">{logoutError}</p>}
            {!live && <div className={styles.sampleBanner}><Info size={15} /> Local test using your saved bureau response. No new bureau call or payment was made.</div>}

            {tab === 'overview' && <>
              <section className={styles.hero} aria-labelledby="overview-title">
                <div><p className={styles.eyebrow}>YOUR CREDIT PICTURE</p><h1 id="overview-title">Your credit picture, made clear.</h1><p>Reported credit facts and separate CreditTrust suggestions in one place.</p><span className={styles.heroDate}><CalendarDays size={15} /> Score dated {displayDate(report.scoreDate)}</span></div>
                <div className={styles.scoreArea}><span>Bureau score</span><div className={styles.gauge}><strong>{report.score ?? '—'}</strong><small>/ 900</small></div><span className={styles.scoreBand}>{scoreBand(report.score)}</span></div>
                <div className={styles.heroTools}><span><CheckCircle2 size={15} /> {live ? 'Saved credit report' : 'Saved JSON test'}</span>{live ? <a href={`/api/score/download?request_id=${encodeURIComponent(requestId)}`}><Download size={16} /> Download PDF</a> : <button type="button" disabled title="PDF needs live report integration"><Download size={16} /> Download PDF</button>}{!live && <small>No PDF is generated in this local test.</small>}</div>
              </section>
              <div className={styles.metrics}>
                <div><Layers3 size={19} /><strong>{report.totalAccounts}</strong><span>Tradelines</span></div>
                <div><CheckCircle2 size={19} /><strong>{report.closedAccounts}</strong><span>Closure dates</span></div>
                <div><AlertTriangle size={19} /><strong>{report.overdueAccounts}</strong><span>Overdue accounts</span></div>
                <div><Search size={19} /><strong>{report.totalEnquiries}</strong><span>Enquiries</span></div>
              </div>
              <div className={styles.twoColumns}>
                <section className={styles.panel}><PanelTitle icon={Wallet} title="Financial snapshot" sub="From available account fields in this JSON." /><div className={styles.moneyRow}><div><span>Reported balance</span><strong>{currency(report.totalBalance)}</strong></div><div><span>Reported overdue</span><strong>{currency(report.overdueBalance)}</strong></div><div className={styles.utilization}><strong>{report.overdueAccounts}</strong><span>Accounts overdue</span></div></div></section>
                <section className={styles.panel}><PanelTitle icon={Target} title="What needs attention" sub="CreditTrust analysis, not a bureau field." /><div className={styles.attention}>{report.insights.slice(0, 2).map((insight) => <div key={insight.id}><AlertTriangle size={17} /><p><strong>{insight.title}</strong><span>{insight.detail}</span></p></div>)}</div></section>
              </div>
              <section className={styles.panel}><PanelTitle icon={Target} title="Your next moves" sub="Suggestions based on this saved report." /><div className={styles.stepGrid}>{report.actionPlan.slice(0, 3).map((step, index) => <div key={index}><b>{index + 1}</b><strong>{['Review', 'Improve', 'Plan'][index]}</strong><span>{step}</span></div>)}</div><button className={styles.textAction} onClick={() => selectTab('plan')}>See action plan <ArrowRight size={15} /></button></section>
            </>}

            {tab === 'reports' && <>
              <div className={styles.pageHeading}><div><h1>My reports</h1><p>Reopen this saved report without another checkout.</p></div><span>{live ? 'Saved' : 'Local test'}</span></div>
              <div className={styles.reportsLayout}>
                <div>
                  <section className={`${styles.panel} ${styles.latestReport}`}><PanelTitle icon={FileText} title="Your source report" sub={`Report dated ${displayDate(report.reportDate)}`} /><div className={styles.latestDetails}><div><span>Bureau score</span><strong>{report.score ?? '—'} <small>/ 900</small></strong></div><div><span>Tradelines</span><strong>{report.totalAccounts}</strong></div><div><span>Enquiries</span><strong>{report.totalEnquiries}</strong></div></div><div className={styles.actionRow}><button type="button" onClick={() => selectTab('overview')}>View report</button>{live ? <a href={`/api/score/download?request_id=${encodeURIComponent(requestId)}`}>Download PDF</a> : <button type="button" disabled>Download PDF</button>}</div></section>
                  <section className={styles.panel}><PanelTitle icon={Layers3} title={live ? 'Saved report history' : 'Local test history'} sub={live ? 'A new report request needs a new payment.' : 'Payment-skip entries on this browser; not separate bureau pulls.'} />{reports.length ? <div className={styles.reportList}>{reports.map((item) => <div key={item.id}><FileText size={17} /><div><strong>{item.id}</strong><span>{displayDate(item.createdAt)} · score {item.score}</span></div><span className={styles.ready}>{live ? 'Saved' : 'Saved locally'}</span>{live && item.requestId ? <a href={`/score/dashboard?request_id=${encodeURIComponent(item.requestId)}`}>View</a> : <button type="button" onClick={() => selectTab('overview')}>View</button>}</div>)}</div> : <p className={styles.empty}>No saved reports yet.</p>}</section>
                </div>
                <section className={styles.panel}><PanelTitle icon={ShieldCheck} title="Report access" /><div className={styles.infoList}><p><strong>Same saved report</strong><span>Reopening it does not trigger a second charge.</span></p><p><strong>New latest report</strong><span>A new bureau request requires a new successful payment.</span></p><p><strong>{live ? 'Saved report' : 'Current test'}</strong><span>{latestLocal ? `Latest entry: ${latestLocal.id}.` : 'No entry yet.'}{!live && ' Payment and entitlement are not connected here.'}</span></p></div><a className={styles.newReport} href="/score?new_report=1">Start a new report request <ArrowRight size={15} /></a></section>
              </div>
            </>}

            {tab === 'accounts' && <>
              <div className={styles.pageHeading}><div><h1>Credit accounts</h1><p>All {report.totalAccounts} tradelines from the saved response.</p></div><span>Source data</span></div>
              <div className={styles.metrics}><div><Layers3 size={19} /><strong>{report.totalAccounts}</strong><span>Total</span></div><div><CheckCircle2 size={19} /><strong>{report.closedAccounts}</strong><span>Closed date present</span></div><div><CreditCard size={19} /><strong>{report.withoutClosureDate}</strong><span>No closure date</span></div><div><AlertTriangle size={19} /><strong>{report.overdueAccounts}</strong><span>Overdue</span></div></div>
              <div className={styles.accountTabs}><button className={styles.selectedSubtab} type="button">Accounts</button><button type="button" onClick={() => selectTab('enquiries')}>Enquiries</button></div>
              <div className={styles.filters}>{(['all', 'closed', 'not-disclosed', 'attention'] as const).map((item) => <button key={item} className={filter === item ? styles.selectedFilter : ''} onClick={() => setFilter(item)} type="button">{item === 'all' ? 'All' : item === 'not-disclosed' ? 'No closure date' : item === 'attention' ? 'Attention' : 'Closed'}</button>)}<label><Search size={16} /><input aria-label="Search accounts" placeholder="Search accounts" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
              <div className={styles.accountsLayout}><div className={styles.accountTable}><div className={styles.accountTableHead}><span>Loan type / lender</span><span>Reported balance</span><span>Status</span></div><div className={styles.accountList}>{shownAccounts.map((account) => <button key={account.id} className={selected?.id === account.id ? styles.selectedAccount : ''} type="button" onClick={() => selectAccount(account.id)}><span className={styles.accountSymbol}><CreditCard size={19} /></span><span className={styles.accountIdentity}><strong>{account.product}</strong><small>{account.lender} · {account.id.replace('account-', 'Account ')}</small></span><span className={styles.accountBalance}><small>Reported balance</small><strong>{currency(account.balance)}</strong></span><span className={styles.accountStatus}>{account.status}</span><ChevronDown size={16} /></button>)}{shownAccounts.length === 0 && <p className={styles.empty}>{report.totalAccounts === 0 ? 'No credit accounts found in this report.' : 'No accounts match this filter.'}</p>}</div></div>{selected && <section ref={accountDetailRef} className={`${styles.panel} ${styles.accountDetail}`}><PanelTitle icon={CreditCard} title={selected.product} sub={selected.lender} /><div className={styles.detailGrid}><div><span>Reported balance</span><strong>{currency(selected.balance)}</strong></div><div><span>Credit limit</span><strong>{currency(selected.limit)}</strong></div><div><span>Overdue amount</span><strong>{currency(selected.overdue)}</strong></div><div><span>Last reported</span><strong>{displayDate(selected.reportedAt)}</strong></div><div><span>Date opened</span><strong>{displayDate(selected.openedAt)}</strong></div><div><span>Closure status</span><strong>{selected.status}</strong></div></div><h3>Payment history buckets as supplied</h3><div className={styles.paymentDots}>{selected.paymentHistory.slice(0, 12).map((bucket, index) => <span key={index}><i className={bucket !== '000' && bucket !== 'STD' ? styles.lateDot : ''} />{bucket}</span>)}</div>{selected.paymentHistory.length === 0 && <p className={styles.fieldNote}>No payment-history buckets in the source.</p>}{selected.negativeFlags.length > 0 && <p className={styles.fieldNote}>Source markers: {selected.negativeFlags.join(', ')}</p>}<p className={styles.fieldNote}>No closure date is not labelled Active. Missing values remain Not reported.</p></section>}</div>
            </>}

            {tab === 'enquiries' && <>
              <div className={styles.pageHeading}><div><h1>Credit enquiries</h1><p>All {report.totalEnquiries} enquiry entries from the saved response.</p></div><span>Source data</span></div>
              <div className={styles.accountTabs}><button type="button" onClick={() => selectTab('accounts')}>Accounts</button><button className={styles.selectedSubtab} type="button">Enquiries</button></div>
              <div className={styles.metrics}><div><Search size={19} /><strong>{report.totalEnquiries}</strong><span>Total entries</span></div><div><CalendarDays size={19} /><strong>{report.last12MonthEnquiries ?? '—'}</strong><span>Source 12-month count</span></div></div>
              <div className={styles.enquiryLayout}><div><section className={styles.panel}><PanelTitle icon={TrendingUp} title="Enquiry timeline" sub="Entry dates in the 12 months ending at report date." /><div className={styles.timeline}>{recentMonths.map((month) => <span key={month.key} className={month.count ? styles.timelineHit : ''} title={`${month.count} enquiries in ${month.key}`}><i />{month.label}</span>)}</div></section><section className={styles.panel}><PanelTitle icon={Search} title="Enquiry entries" /><div className={styles.enquiryList}>{report.enquiries.map((entry) => <div key={entry.id}><span className={styles.enquiryDate}>{displayDate(entry.date)}</span><div><strong>{entry.purpose}</strong><span>{entry.lender}{entry.purposeCode ? ` · Source code ${entry.purposeCode}` : ''}</span></div><span>{currency(entry.amount)}</span><small>{entry.id.replace('enquiry-', 'Entry ')}</small></div>)}</div></section></div><section className={styles.panel}><PanelTitle icon={Info} title="How to read this" /><div className={styles.infoList}><p><strong>Source entries</strong><span>This list mirrors the saved response; opening it makes no new enquiry.</span></p><p><strong>Source summary</strong><span>The 12-month count is shown separately and is not recalculated from entry dates.</span></p><p><strong>Missing fields</strong><span>Amount or lender is shown as Not reported when unavailable.</span></p></div></section></div>
            </>}

            {tab === 'plan' && <>
              <div className={styles.pageHeading}><div><h1>Your action plan</h1><p>CreditTrust suggestions based on this saved report.</p></div><span>Interpretation</span></div>
              <div className={styles.metrics}><div><AlertTriangle size={19} /><strong>{report.overdueAccounts}</strong><span>Overdue account</span></div><div><Search size={19} /><strong>{report.totalEnquiries}</strong><span>Enquiries</span></div><div><Target size={19} /><strong>{report.actionPlan.length}</strong><span>Suggested steps</span></div></div>
              <div className={styles.planLayout}><section className={styles.panel}><PanelTitle icon={Target} title="Practical next steps" sub="Guidance, not bureau-reported fields or an approval promise." /><div className={styles.planList}>{report.actionPlan.map((step, index) => <div key={index} className={styles.planItem}><span className={styles.planNumber}>{index + 1}</span><div><small>{['Review now', 'Review usage', 'Check history', 'Before applying'][index] || 'Next step'}</small><h3>{['Overdue position', 'Credit utilisation', 'Repayment history', 'Application timing'][index] || 'Credit review'}</h3><p>{step}</p><button type="button" onClick={() => selectTab(index === 3 ? 'enquiries' : 'accounts')}>View source detail <ArrowRight size={13} /></button></div><label aria-label={`Mark step ${index + 1} done`}><input type="checkbox" checked={completed.includes(index)} onChange={() => setCompleted((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])} /></label></div>)}</div></section><div><section className={styles.panel}><PanelTitle icon={Info} title="Why these steps" /><div className={styles.infoList}>{report.insights.map((insight) => <p key={insight.id}><strong>{insight.title}</strong><span>{insight.detail}</span></p>)}</div></section><section className={styles.panel}><PanelTitle icon={Headphones} title="Need help?" /><a className={styles.newReport} href="mailto:support@credittrust.in?subject=Score%20report%20help">Contact support <ArrowRight size={15} /></a></section></div></div>
            </>}

            <p className={styles.disclaimer}>{live ? 'CreditTrust suggestions are separate from bureau data.' : 'Local test with an existing saved response. CreditTrust suggestions are separate from source data.'} No loan approval or score improvement is guaranteed.</p>
          </div>
        </div>
      </div>

      <nav className={styles.mobileNav} aria-label="Mobile customer navigation">
        {nav.filter((item) => item.id !== 'enquiries').map(({ id, label, icon: Icon }) => <button key={id} type="button" className={tab === id || (id === 'accounts' && tab === 'enquiries') ? styles.activeMobileNav : ''} onClick={() => selectTab(id)}><Icon size={20} /><span>{label === 'My Reports' ? 'Reports' : label === 'Credit Accounts' ? 'Accounts' : label === 'Action Plan' ? 'Plan' : label}</span></button>)}
      </nav>
    </div>
  );
}
