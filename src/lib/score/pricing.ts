import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export async function getScorePrice() {
  const { data, error } = await createAdminClient()
    .from('score_service_settings')
    .select('report_price_inr')
    .eq('id', 1)
    .single();
  if (error || !data) throw new Error('Score report pricing is unavailable');
  const amount = Number(data.report_price_inr);
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
    throw new Error('Score report pricing is invalid');
  }
  return amount;
}
