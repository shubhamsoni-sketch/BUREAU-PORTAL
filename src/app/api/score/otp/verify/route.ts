import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getScoreViewer, setScoreViewer } from '@/lib/score/session';
import { scoreOtpHash, setScoreMobile, scoreOtpOriginAllowed } from '@/lib/score/otp';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  if (process.env.SCORE_SMS_ENABLED !== 'true') return NextResponse.json({error:'SMS verification is not enabled.'},{status:503});
  if (!scoreOtpOriginAllowed(request)) return NextResponse.json({error:'Invalid request origin.'},{status:403});
  const body = await request.json().catch(()=>null);
  const id = String(body?.challenge_id||'');
  const otp = String(body?.otp||'');
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^\d{6}$/.test(otp)) return NextResponse.json({error:'Enter the 6-digit OTP.'},{status:400});
  try {
    const viewer = getScoreViewer(request);
    if (!viewer) return NextResponse.json({error:'Session expired. Request another OTP.'},{status:401});
    const db = createAdminClient();
    const {data,error} = await db.rpc('score_verify_otp',{p_id:id,p_viewer:viewer,p_hash:scoreOtpHash(id,otp)});
    if (error) throw error;
    if (!data?.ok) return NextResponse.json({error:'Invalid, expired or already used OTP. Request a new code if needed.'},{status:400});
    const response = NextResponse.json({verified:true},{headers:{'Cache-Control':'no-store'}});
    setScoreViewer(response,data.viewer_id);
    setScoreMobile(response,data.viewer_id,data.mobile);
    return response;
  } catch { return NextResponse.json({error:'Verification unavailable. Please try again.'},{status:503}); }
}
