'use client';
import { useCallback, useEffect, useState } from 'react';
import { authFetch, downloadAuthenticatedFile } from '@/lib/supabase/auth-fetch';

type Row = { id: string; customer_name: string; pan: string; mobile: string; status: string; transaction_id: string | null; pdf_path: string | null; error: string | null; pdf_error: string | null; created_at: string };
type Detail = Row & { raw_response: unknown; request_payload: unknown; consent_at: string; pdf_url: string | null };
const base = '/api/admin-cibil-v1-dtc/history';
const button = 'rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium disabled:opacity-40';

export default function DtcHistory() {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const res = await authFetch(`${base}?${new URLSearchParams({ page: String(page), search, from, to })}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'History unavailable');
        if (!cancelled) { setRows(data.reports); setTotal(data.total); }
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : 'History unavailable'); }
      finally { if (!cancelled) setLoading(false); }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [page, search, from, to, revision]);
  const download = useCallback(async (id: string, format: 'pdf' | 'json') => {
    try { await downloadAuthenticatedFile(`${base}?id=${id}&format=${format}`, `cibil-v1-dtc-${id}.${format}`); }
    catch (e) { setError(e instanceof Error ? e.message : 'Download failed'); }
  }, []);
  async function view(id: string) {
    setError('');
    try {
      const res = await authFetch(`${base}?id=${id}`); const data = await res.json();
      if (!res.ok) throw new Error(data.error); setDetail(data.report);
    } catch (e) { setError(e instanceof Error ? e.message : 'Details unavailable'); }
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <input aria-label="Search DTC reports" placeholder="Name, PAN, mobile or transaction ID" className="min-w-64 rounded-lg border p-2 text-sm" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
      <label className="text-xs">From (IST) <input aria-label="DTC from date" type="date" className="rounded border p-2" value={from} onChange={e => { setFrom(e.target.value); setPage(0); }} /></label>
      <label className="text-xs">To (IST) <input aria-label="DTC to date" type="date" className="rounded border p-2" value={to} onChange={e => { setTo(e.target.value); setPage(0); }} /></label>
      <button className={button} onClick={() => setRevision(v => v + 1)}>Refresh</button>
      <a className={button} href="/admin-cibil-v1-dtc">New DTC pull</a>
    </div>
    <p className="text-xs text-slate-500">Admin DTC requests only. Pending/unknown requests must be checked before another pull. Downloads do not trigger a new bureau request.</p>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full whitespace-nowrap text-left text-xs">
        <thead className="bg-slate-50 text-slate-600"><tr>{['Customer', 'PAN / Mobile', 'Requested (IST)', 'Status', 'Transaction ID', 'Downloads'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{loading ? <tr><td colSpan={6} className="p-6 text-center">Loading...</td></tr> : rows.length ? rows.map(row => <tr key={row.id} className="border-t">
          <td className="p-3 font-semibold">{row.customer_name}</td><td className="p-3">{row.pan}<br />{row.mobile}</td>
          <td className="p-3">{new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
          <td className="p-3"><span className={row.status === 'success' ? 'text-emerald-700' : 'text-amber-700'}>{row.status}</span>{(row.error || row.pdf_error) && <p className="max-w-64 whitespace-normal pt-1 text-slate-500">{row.error || row.pdf_error}</p>}</td>
          <td className="p-3">{row.transaction_id || '-'}</td>
          <td className="space-x-2 p-3"><button className={button} onClick={() => view(row.id)}>Details / JSON</button>{row.pdf_path && <button className={button} onClick={() => download(row.id, 'pdf')}>PDF</button>}</td>
        </tr>) : <tr><td colSpan={6} className="p-6 text-center">No DTC requests found.</td></tr>}</tbody>
      </table>
    </div>
    <div className="flex items-center gap-3 text-xs"><button className={button} disabled={loading || page === 0} onClick={() => setPage(v => v - 1)}>Previous</button><span>Page {page + 1} | {total} requests</span><button className={button} disabled={loading || (page + 1) * 50 >= total} onClick={() => setPage(v => v + 1)}>Next</button></div>
    {detail && <div role="dialog" aria-modal="true" aria-label="DTC request details" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl space-y-4 overflow-auto rounded-2xl bg-white p-5">
        <div className="flex justify-between"><h2 className="font-semibold">{detail.customer_name} | {detail.status}</h2><button className={button} onClick={() => setDetail(null)}>Close</button></div>
        <p className="text-xs">Request: {detail.id}<br />Transaction: {detail.transaction_id || '-'}<br />Consent recorded: {new Date(detail.consent_at).toLocaleString('en-IN')}</p>
        <div className="flex gap-2">{detail.raw_response != null && <button className={button} onClick={() => download(detail.id, 'json')}>Download JSON</button>}{detail.pdf_path && <button className={button} onClick={() => download(detail.id, 'pdf')}>Download PDF</button>}{!detail.pdf_path && detail.pdf_url && <a className={button} href={detail.pdf_url} target="_blank" rel="noopener noreferrer">Provider PDF link</a>}</div>
        <p className="text-sm text-amber-800">{detail.error || detail.pdf_error}</p>
        <pre className="max-h-96 overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(detail.raw_response ?? { request: detail.request_payload, status: detail.status, error: detail.error }, null, 2)}</pre>
      </div>
    </div>}
  </section>;
}
