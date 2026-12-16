'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminLayout from '@/components/AdminLayout';
import { authFetch } from '@/lib/supabase/auth-fetch';

export default function AdminScoreSettings() {
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    authFetch('/api/admin-score-price').then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load price');
      setAmount(String(data.amount));
    }).catch((error) => setMessage(error instanceof Error ? error.message : 'Unable to load price'));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await authFetch('/api/admin-score-price', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save price');
      setAmount(String(data.amount));
      setMessage(`Saved. New Score orders will use ₹${Number(data.amount).toLocaleString('en-IN')}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save price');
    } finally {
      setBusy(false);
    }
  }

  return <AdminLayout title="Score Pricing">
    <div className="mx-auto max-w-2xl p-5 md:p-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-950">Score report price</h1>
        <p className="mt-2 text-sm text-slate-600">This controls the amount shown on the Score portal. Existing payment orders keep their original amount.</p>
        <form onSubmit={save} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">Price in INR
            <input type="number" min="1" max="10000" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-950" />
          </label>
          <button type="submit" disabled={busy || !amount} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save price'}</button>
        </form>
        {message && <p role="status" className="mt-4 text-sm text-slate-700">{message}</p>}
      </div>
    </div>
  </AdminLayout>;
}
