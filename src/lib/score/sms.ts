import 'server-only';

export async function sendScoreOtp(mobile: string, otp: string, correlationId: string) {
  const username = process.env.SCORE_SMS_USERNAME;
  const password = process.env.SCORE_SMS_PASSWORD;
  const sender = process.env.SCORE_SMS_SENDER;
  const template = process.env.SCORE_SMS_TEMPLATE_ID;
  const entity = process.env.SCORE_SMS_ENTITY_ID;
  if (!username || !password || !sender || !template || !entity) throw new Error('SMS configuration unavailable');
  if (!/^[6-9]\d{9}$/.test(mobile) || !/^\d{6}$/.test(otp)) throw new Error('Invalid SMS input');
  const response = await fetch('https://pgapi.sparc.smartping.io/fe/api/v1/message', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
      Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ unicode: false, sender,
      message: { recipient: `91${mobile}`, corelationId: correlationId,
        text: `Dear Customer, ${otp} is the OTP for your login. Please do not share this code to anyone.\n\n-CREDITTRUST` },
      extra: { dltContentId: template, dltPrincipalEntityId: entity } }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.state !== 'SUBMIT_ACCEPTED' || !result?.transactionId
      || (result.statusCode !== undefined && result.statusCode !== 200)) throw new Error('SMS submission not confirmed');
  return String(result.transactionId);
}
