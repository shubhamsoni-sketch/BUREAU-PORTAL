import { randomInt, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getScoreViewer, newScoreViewer, setScoreViewer } from '@/lib/score/session';
import { scoreOtpHash, scoreIpHash, scoreOtpOriginAllowed } from '@/lib/score/otp';
import { sendScoreOtp } from '@/lib/score/sms';
import { requestIp } from '@/lib/b2c/security';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  if (process.env.SCORE_SMS_ENABLED !== 'true') return NextResponse.json({error:'SMS verification is not enabled.'},{status:503});
  if (!scoreOtpOriginAllowed(request)) return NextResponse.json({error:'Invalid request origin.'},{status:403});
  const body = await request.json().catch(()=>null);
  const mobile = String(body?.mobile || '');
  if (!/^[6-9]\d{9}$/.test(mobile)) return NextResponse.json({error:'Enter a valid mobile number.'},{status:400});
  try {
    const viewer = getScoreViewer(request) || newScoreViewer();
    const id = randomUUID();
    const otp = randomInt(100000,1000000).toString();
    const db = createAdminClient();
    const {data,error} = await db.rpc('score_reserve_otp',{p_id:id,p_viewer:viewer,p_mobile:mobile,
      p_ip:scoreIpHash(requestIp(request) || 'unknown'),p_hash:scoreOtpHash(id,otp)});
    if (error) throw error;
    if (!data?.ok) return NextResponse.json({error:'Please wait before requesting another OTP.',retry_after:data?.retry_after||60},
      {status:429,headers:{'Retry-After':String(data?.retry_after||60)}});
    // No automatic send retry: a network timeout may still have delivered an SMS.
    const tx = await sendScoreOtp(mobile,otp,id);
    const saved = await db.from('score_otp_challenges').update({state:'sent',transaction_id:tx})
      .eq('id',id).eq('state','sending').select('id').maybeSingle();
    if (saved.error || !saved.data) throw new Error('Challenge unavailable');
    const response = NextResponse.json({challenge_id:id,retry_after:60,expires_in:300},{headers:{'Cache-Control':'no-store'}});
    setScoreViewer(response,viewer);
    return response;
  } catch {
    return NextResponse.json({error:'Unable to confirm OTP dispatch. Wait 60 seconds before trying again.'},{status:503});
  }
}
