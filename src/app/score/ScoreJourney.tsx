'use client';

import Image from 'next/image';
import Script from 'next/script';
import { CSSProperties, FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CreditCard,
  FileSearch2,
  Gauge,
  Headphones,
  Lightbulb,
  LockKeyhole,
  MapPin,
  SearchCheck,
  ShieldCheck,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import styles from './journey.module.css';
import { STATE_CODE_BY_NAME } from '@/lib/bureau/state-codes';
import { addPreviewReport, readPreviewReports } from './dashboard-preview/preview-store';

type Stage = 'start' | 'otp' | 'details' | 'payment' | 'confirmation';
type Details = {
  pan: string;
  dob: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
};

const testOtp = '123456';
const smsEnabled = process.env.NEXT_PUBLIC_SCORE_SMS_ENABLED === 'true';
const otpPreviewEnabled = !smsEnabled && process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_SCORE_OTP_ENABLED !== 'false';
const checkoutEnabled = process.env.NEXT_PUBLIC_SCORE_CHECKOUT_ENABLED === 'true';
const initialDetails: Details = { pan: '', dob: '', address: '', city: '', state: '', pincode: '' };
const steps = ['Your details', 'Credit profile', 'Payment'];
const scoreBenefits = [
  {
    icon: Gauge,
    title: 'NO CIBIL SCORE AFFECTED',
    text: 'A self-check is designed not to lower your score.',
  },
  {
    icon: SearchCheck,
    title: 'NO ENQUIRY HIT',
    text: 'No lender-style hard enquiry in the intended flow.',
  },
  {
    icon: TrendingUp,
    title: 'BECOME LOAN READY',
    text: 'See what deserves attention before you apply.',
  },
  {
    icon: Lightbulb,
    title: 'EASY LOAN APPROVAL SUGGESTIONS',
    text: 'Practical steps, never an approval promise.',
  },
];
const copy = {
  start: {
    eyebrow: 'YOUR CREDIT, EXPLAINED',
    title: 'Know your\ncredit score.',
    body: 'Get a clearer view of your credit health. See what your report may reveal before you make your next financial move.',
    highlight: 'Your score is the start. Your report gives it context.',
    icon: Smartphone,
  },
  otp: {
    eyebrow: 'A SIMPLE VERIFICATION STEP',
    title: 'Your journey stays in your hands.',
    body: 'Confirm your mobile number before sharing the information needed to locate your credit report.',
    highlight: 'Keep your contact details accurate for your report request.',
    icon: ShieldCheck,
  },
  details: {
    eyebrow: 'FROM REPORT TO ROADMAP',
    title: 'See your path to loan readiness.',
    body: 'Understand your credit profile, spot what needs attention, and plan your next move with more confidence.',
    highlight: 'Practical guidance, never an approval or score-improvement guarantee.',
    icon: FileSearch2,
  },
  payment: {
    eyebrow: 'WHAT YOUR PAYMENT COVERS',
    title: 'Your credit report, made clearer.',
    body: 'Your payment covers your credit report and a clear view of the accounts, repayment history and enquiries behind your score.',
    highlight: 'See exactly what your report includes before you pay.',
    icon: CreditCard,
  },
};

function validDob(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date < new Date()
  );
}

export default function ScoreJourney() {
  const [stage, setStage] = useState<Stage>('start');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [details, setDetails] = useState<Details>(initialDetails);
  const [consent, setConsent] = useState(false);
  const [profileStep, setProfileStep] = useState<'identity' | 'address'>('identity');
  const [error, setError] = useState('');
  const [illustrativeScore, setIllustrativeScore] = useState(300);
  const [hasLocalReport, setHasLocalReport] = useState(false);
  const [reportPrice, setReportPrice] = useState<number | null>(null);
  const [requestId, setRequestId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [paymentSessionId, setPaymentSessionId] = useState('');
  const [paymentMode, setPaymentMode] = useState('production');
  const [busy, setBusy] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [reportReady, setReportReady] = useState(false);
  const stepNumber = stage === 'details' ? 2 : (stage === 'payment' || stage === 'confirmation') ? 3 : 1;
  const current = copy[stage === 'confirmation' ? 'payment' : stage];
  const StoryIcon = current.icon;

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      setHasLocalReport(readPreviewReports().length > 0);
    }
    fetch('/api/score/price', { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => setReportPrice(typeof data?.amount === 'number' ? data.amount : checkoutEnabled ? null : 99))
      .catch(() => setReportPrice(checkoutEnabled ? null : 99));
  }, []);

  useEffect(() => {
    if (!sessionStorage.getItem('ct_score_tab_verified')) {
      void fetch('/api/score/logout', { method: 'POST' });
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const returnedRequest = params.get('request_id');
    const returnedOrder = params.get('order_id');
    if (returnedRequest && returnedOrder) {
      setRequestId(returnedRequest);
      setOrderId(returnedOrder);
      setStage('payment');
      finishOrder(returnedRequest, returnedOrder);
      return;
    }
    if (!checkoutEnabled) return;
    fetch('/api/score/status', { cache: 'no-store' }).then((response) => response.json()).then((result) => {
      if (result.status === 'generated') {
        if (!params.has('new_report')) window.location.replace('/score/dashboard');
      } else if (result.order_id && result.request_id) {
        setRequestId(result.request_id);
        setOrderId(result.order_id);
        setPaymentSessionId(result.payment_session_id || '');
        setPaymentMode(result.mode || 'production');
        setStage('payment');
        if (result.status === 'payment_pending' || result.status === 'paid') {
          finishOrder(result.request_id, result.order_id);
        } else {
          setError('Your existing order needs review. Do not pay again; contact support.');
        }
      }
    }).catch(() => undefined);
  }, []);

  function finishOrder(targetRequest: string, targetOrder: string) {
    setBusy(true);
    setError('');
    setStage('confirmation');
    (async () => {
      const verified = await fetch('/api/score/verify-payment', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: targetRequest, order_id: targetOrder }),
      });
      const result = await verified.json();
      if (!verified.ok || !result.paid) throw new Error(result.error || 'Payment is not yet confirmed. Please check again.');
      setPaymentConfirmed(true);
      const generated = await fetch('/api/score/generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: targetRequest }),
      });
      const report = await generated.json();
      if (!generated.ok) throw new Error(report.error || 'Report processing is not complete. Contact support; do not pay again.');
      if (report.ready) { setReportReady(true); return; }
      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        const response = await fetch('/api/score/status?request_id=' + encodeURIComponent(targetRequest), { cache: 'no-store' });
        const status = await response.json();
        if (response.ok && status.status === 'generated') { setReportReady(true); return; }
        if (response.ok && !['paid', 'generating'].includes(status.status)) break;
      }
      throw new Error('Payment received. Your report is still being prepared or needs review. Check again shortly; do not pay again.');
    })().catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to verify payment.'))
      .finally(() => setBusy(false));
  }

  useEffect(() => {
    if (stage !== 'start') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIllustrativeScore(742);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min((now - start) / 1550, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setIllustrativeScore(Math.round(300 + 442 * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [stage]);

  function goTo(next: Stage) {
    setError('');
    if (next === 'details') setProfileStep(stage === 'payment' ? 'address' : 'identity');
    setStage(next);
  }

  function updateDetail(key: keyof Details, value: string) {
    setDetails((currentDetails) => ({ ...currentDetails, [key]: value }));
    setError('');
  }

  async function sendOtp() {
    if (busy || resendIn > 0) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/score/otp/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mobile }),
      });
      const result = await response.json();
      setResendIn(result.retry_after || 60);
      if (!response.ok) throw new Error(result.error || 'OTP could not be sent.');
      setChallengeId(result.challenge_id);
      setOtp('');
      goTo('otp');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to send OTP.'); }
    finally { setBusy(false); }
  }

  function submitStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().split(/\s+/).length < 2) return setError('Enter your first and last name.');
    if (!/^[6-9]\d{9}$/.test(mobile))
      return setError('Enter a valid 10-digit Indian mobile number.');
    if (smsEnabled) { void sendOtp(); return; }
    if (!otpPreviewEnabled) return setError('Mobile verification is currently unavailable.');
    goTo('otp');
  }

  async function submitOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (smsEnabled) {
      if (!/^\d{6}$/.test(otp)) return setError('Enter the 6-digit OTP sent to your mobile.');
      setBusy(true);
      setError('');
      try {
        const response = await fetch('/api/score/otp/verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challenge_id: challengeId, otp }),
        });
        const result = await response.json();
        if (!response.ok || !result.verified) throw new Error(result.error || 'OTP verification failed.');
        sessionStorage.setItem('ct_score_tab_verified', '1');
        const statusResponse = await fetch('/api/score/status', { cache: 'no-store' });
        if (!statusResponse.ok) throw new Error('Unable to check saved reports. Please reload before continuing.');
        const saved = await statusResponse.json();
        if (saved.status === 'generated' && !new URLSearchParams(window.location.search).has('new_report')) {
          window.location.replace('/score/dashboard'); return;
        }
        if (saved.status !== 'generated' && saved.order_id && saved.request_id) {
          setRequestId(saved.request_id); setOrderId(saved.order_id);
          setPaymentSessionId(saved.payment_session_id || ''); setPaymentMode(saved.mode || 'production');
          goTo('payment'); return;
        }
        goTo('details');
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Verification unavailable.'); }
      finally { setBusy(false); }
      return;
    }
    if (!otpPreviewEnabled) return setError('Mobile verification is unavailable.');
    if (otp !== testOtp) return setError('Enter the test code shown below.');
    goTo('details');
  }

  async function submitDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(details.pan)) return setError('Enter a valid PAN number.');
    if (!validDob(details.dob)) return setError('Enter a valid past date of birth.');
    if (window.matchMedia('(max-width: 700px)').matches && profileStep === 'identity') {
      setError('');
      setProfileStep('address');
      return;
    }
    if (
      details.address.trim().length < 5 ||
      details.city.trim().length < 2 ||
      details.state.trim().length < 2 ||
      !/^\d{6}$/.test(details.pincode)
    ) {
      return setError('Complete your address, city, state and 6-digit pincode.');
    }
    if (!consent) return setError('Review and accept the consent statement to continue.');
    if (checkoutEnabled && reportPrice === null) return setError('Report price is unavailable. Please try again later.');
    if (!checkoutEnabled) return goTo('payment');
    setBusy(true);
    try {
      const response = await fetch('/api/score/start', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: name, mobile, ...details, consent }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save report request.');
      setRequestId(data.request_id);
      goTo('payment');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save report request.');
    } finally { setBusy(false); }
  }

  async function pay() {
    if (!requestId || busy || reportPrice === null) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/score/create-order', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, expected_amount: reportPrice }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to create payment order.');
      setOrderId(data.order_id);
      setPaymentSessionId(data.payment_session_id || '');
      setPaymentMode(data.mode || 'production');
      if (Number(data.amount) !== reportPrice) {
        throw new Error('The report price changed. Please refresh and review the new amount before paying.');
      }
      const sdk = (window as unknown as { Cashfree?: (options: { mode: string }) => { checkout: (options: { paymentSessionId: string; redirectTarget: string }) => Promise<unknown> } }).Cashfree;
      if (!sdk || !data.payment_session_id) throw new Error('Secure checkout could not load. Contact support; do not start another order.');
      await sdk({ mode: data.mode }).checkout({ paymentSessionId: data.payment_session_id, redirectTarget: '_self' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open secure checkout.');
    } finally { setBusy(false); }
  }

  async function resumeCheckout() {
    const sdk = (window as unknown as { Cashfree?: (options: { mode: string }) => { checkout: (options: { paymentSessionId: string; redirectTarget: string }) => Promise<unknown> } }).Cashfree;
    if (!sdk || !paymentSessionId) return setError('Secure checkout could not load. Please refresh this page.');
    setError('');
    try {
      await sdk({ mode: paymentMode }).checkout({ paymentSessionId, redirectTarget: '_self' });
    } catch {
      setError('Checkout could not open. Please try again or contact support; do not start a new order.');
    }
  }

  return (
    <main className={`${styles.page} ${stage === 'start' ? styles.pageStart : styles.pageJourney} ${stage === 'details' && profileStep === 'address' ? styles.pageAddress : ''}`}>
      {checkoutEnabled && <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" strategy="afterInteractive" />}
      <header className={styles.header}>
        <a href="https://credittrust.in" className={styles.brand} aria-label="CreditTrust home">
          <Image
            src="/assets/brand-preview/credittrust-loop-gradient-concept.png"
            alt="CreditTrust"
            width={2172}
            height={724}
            priority
          />
        </a>
        <a
          className={styles.support}
          href="mailto:support@credittrust.in?subject=Score%20website%20support"
        >
          <Headphones size={16} /> Support
        </a>
      </header>

      <div className={styles.layout}>
        <section
          className={`${styles.story} ${stage === 'start' ? styles.storyStart : ''} ${stage === 'details' ? styles.storyDetails : ''} ${stage === 'payment' ? styles.storyPayment : ''}`}
          aria-labelledby="story-title"
        >
          <div key={stage} className={styles.storyContent}>
            <p className={styles.eyebrow}>
              <span /> {current.eyebrow}
            </p>
            <h1 id="story-title">
              {current.title.split('\n').map((line, index) => (
                <span key={line} className={index ? styles.titleAccent : undefined}>
                  {line}
                </span>
              ))}
            </h1>
            <p className={styles.storyText}>{current.body}</p>
            {stage === 'start' && (
              <p className={styles.mobileStartIntro}>
                Get a clear view of your credit health and next steps for loan readiness.
              </p>
            )}
            {stage === 'start' ? (
              <div className={styles.showcase}>
                <div className={styles.featureList} aria-label="Score journey benefits">
                  {scoreBenefits.map(({ icon: Icon, title, text }) => (
                    <div className={styles.feature} key={title}>
                      <span className={styles.featureIcon}>
                        <Icon size={17} />
                      </span>
                      <div>
                        <strong>{title}</strong>
                        <small>{text}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  className={styles.phoneScene}
                  aria-label="Illustrative CreditTrust score report"
                >
                  <div className={styles.phoneGrid} aria-hidden="true" />
                  <div className={styles.phone} aria-hidden="true">
                    <div className={styles.phoneNotch} />
                    <div className={styles.phoneScreen}>
                      <div className={styles.phoneBrand}>
                        CreditTrust <span>EXAMPLE ONLY</span>
                      </div>
                      <p>Your credit, at a glance.</p>
                      <div
                        className={styles.scoreRing}
                        style={
                          {
                            '--score-progress': `${Math.round(((illustrativeScore - 300) / 600) * 270)}deg`,
                          } as CSSProperties
                        }
                      >
                        <span>{illustrativeScore}</span>
                      </div>
                      <small>ILLUSTRATIVE SCORE</small>
                      <div className={styles.phoneSignal}>
                        <span /> Payment history
                      </div>
                      <div className={styles.phoneSignal}>
                        <span /> Credit usage
                      </div>
                      <div className={styles.phoneSignal}>
                        <span /> Recent enquiries
                      </div>
                    </div>
                  </div>
                  <div className={styles.floatBadge} aria-hidden="true">
                    <FileSearch2 size={17} /> Report view
                  </div>
                </div>
              </div>
            ) : stage === 'details' ? (
              <div className={styles.readinessShowcase}>
                <div className={styles.readinessVisual} aria-hidden="true">
                  <div className={styles.readinessHalo} />
                  <div className={styles.readinessChart}>
                    <div className={styles.readinessChartTop}>
                      <span>CreditTrust</span>
                      <span>YOUR ROADMAP</span>
                    </div>
                    <strong>Credit health, made clearer.</strong>
                    <div className={styles.readinessTrack}>
                      <span>
                        <SearchCheck size={15} />
                      </span>
                      <i />
                      <span>
                        <Lightbulb size={15} />
                      </span>
                      <i />
                      <span>
                        <TrendingUp size={15} />
                      </span>
                    </div>
                    <div className={styles.readinessLabels}>
                      <span>Understand</span>
                      <span>Plan</span>
                      <span>Progress</span>
                    </div>
                    <div className={styles.readinessChartFooter}>
                      <Gauge size={17} /> Insights from your report, when available
                    </div>
                  </div>
                  <div className={styles.readinessSpark}>
                    <TrendingUp size={20} />
                  </div>
                </div>
                <div className={styles.readinessBenefits} aria-label="Credit health benefits">
                  <div className={styles.readinessBenefit}>
                    <span>
                      <SearchCheck size={20} />
                    </span>
                    <div>
                      <strong>Be loan ready</strong>
                      <small>Know what lenders may review before you apply.</small>
                    </div>
                  </div>
                  <div className={styles.readinessBenefit}>
                    <span>
                      <TrendingUp size={20} />
                    </span>
                    <div>
                      <strong>Improve credit habits</strong>
                      <small>Spot repayment and credit-use patterns to work on.</small>
                    </div>
                  </div>
                  <div className={styles.readinessBenefit}>
                    <span>
                      <Lightbulb size={20} />
                    </span>
                    <div>
                      <strong>Get practical suggestions</strong>
                      <small>Find sensible next steps from your report.</small>
                    </div>
                  </div>
                </div>
              </div>
            ) : stage === 'payment' ? (
              <div className={styles.paymentShowcase}>
                <div className={styles.reportVisual} aria-hidden="true">
                  <div className={styles.reportSheet}>
                    <div className={styles.reportSheetTop}>
                      <FileSearch2 size={22} />
                      <span>CREDITTRUST REPORT</span>
                    </div>
                    <strong>Your credit picture</strong>
                    <div className={styles.reportRow}>
                      <span>Accounts</span>
                      <i />
                    </div>
                    <div className={styles.reportRow}>
                      <span>Payment history</span>
                      <i />
                    </div>
                    <div className={styles.reportRow}>
                      <span>Enquiries</span>
                      <i />
                    </div>
                  </div>
                  <div className={styles.reportPrice}>
                    <small>REPORT PRICE</small>
                    <div>
                      <strong>{reportPrice === null ? 'Price unavailable' : `₹${reportPrice.toLocaleString('en-IN')}`}</strong>
                    </div>
                  </div>
                </div>
                <div className={styles.paymentBenefits} aria-label="What the report includes">
                  <div>
                    <FileSearch2 size={18} />
                    <span>Credit report access</span>
                  </div>
                  <div>
                    <Gauge size={18} />
                    <span>Clear credit insights</span>
                  </div>
                  <div>
                    <Lightbulb size={18} />
                    <span>Practical next steps</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className={styles.illustration} aria-hidden="true">
                <div className={styles.orbit} />
                <div className={styles.illustrationCard}>
                  <div className={styles.illustrationIcon}>
                    <StoryIcon size={34} strokeWidth={1.8} />
                  </div>
                  <div className={styles.illustrationLines}>
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className={styles.illustrationSeal}>
                    <BadgeCheck size={18} />
                  </span>
                </div>
                <span className={styles.sparkOne} />
                <span className={styles.sparkTwo} />
              </div>
            )}
            <p className={styles.storyHighlight}>
              <ShieldCheck size={17} /> {current.highlight}
            </p>
            {stage === 'start' && !checkoutEnabled && (
              <p className={styles.mobileTestNotice}>
                TEST MODE · Use fictional details; no live report or payment.
              </p>
            )}
          </div>
        </section>

        <section
          className={styles.formSide}
          aria-labelledby={stage === 'start' ? 'story-title' : 'form-title'}
        >
          <div className={`${styles.formCard} ${stage === 'start' ? styles.startFormCard : ''}`}>
            <div className={styles.formTop}>
              <span>CREDITTRUST SCORE JOURNEY</span>
              <span>{checkoutEnabled ? 'SECURE REPORT' : 'TEST MODE'}</span>
            </div>
            {!checkoutEnabled && <p className={styles.testNotice}>
              Use fictional details. SMS, report retrieval and payment are inactive.
            </p>}
            <div className={styles.steps} aria-label={`Step ${stepNumber} of 3`}>
              {steps.map((label, index) => (
                <div
                  className={`${styles.step} ${index + 1 <= stepNumber ? styles.stepActive : ''}`}
                  key={label}
                >
                  <b>{String(index + 1).padStart(2, '0')}</b>
                  <span>{label}</span>
                </div>
              ))}
            </div>

            {stage === 'start' && (
              <form key="start" className={styles.form} onSubmit={submitStart} noValidate>
                <div className={styles.formIntro}>
                  <p>STEP 01 / GET STARTED</p>
                  <h2 id="form-title">Check your credit score.</h2>
                  <span>Start with your name and mobile number.</span>
                </div>
                <label className={styles.field}>
                  Full name
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setError('');
                    }}
                  />
                </label>
                <label className={styles.field}>
                  Mobile number
                  <div className={styles.phoneField}>
                    <span>+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      value={mobile}
                      onChange={(event) => {
                        setMobile(event.target.value.replace(/\D/g, '').slice(0, 10));
                        setError('');
                      }}
                    />
                  </div>
                </label>
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
                <button className={styles.primary} type="submit" disabled={busy || (smsEnabled && resendIn > 0)}>
                  {busy ? 'Sending...' : smsEnabled && resendIn > 0 ? `Try again in ${resendIn}s` : 'Continue'} <ArrowRight size={18} />
                </button>
                {process.env.NODE_ENV === 'development' && hasLocalReport && (
                  <a className={styles.back} href="/score/dashboard-preview">
                    View saved local report
                  </a>
                )}
                <p className={styles.formHint}>
                  <LockKeyhole size={15} /> {smsEnabled ? 'We will send an SMS to verify your mobile number.' : 'Local preview. Use fictional details only.'}
                </p>
              </form>
            )}

            {stage === 'otp' && (
              <form key="otp" className={styles.form} onSubmit={submitOtp} noValidate>
                <div className={styles.formIntro}>
                  <p>STEP 01 / VERIFY MOBILE</p>
                  <h2 id="form-title">Enter the code.</h2>
                  <span>
                    Verify +91 {mobile.slice(0, 2)}****{mobile.slice(-4)} to continue.
                  </span>
                </div>
                <label className={styles.field}>
                  6-digit OTP
                  <input
                    className={styles.otpInput}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={6}
                    value={otp}
                    onChange={(event) => {
                      setOtp(event.target.value.replace(/\D/g, '').slice(0, 6));
                      setError('');
                    }}
                  />
                </label>
                {otpPreviewEnabled && <p className={styles.testCode}>
                  Test code: <strong>{testOtp}</strong>
                </p>}
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
                <button className={styles.primary} type="submit" disabled={busy}>
                  {busy ? 'Verifying...' : 'Verify & continue'} <ArrowRight size={18} />
                </button>
                {smsEnabled && <button className={styles.back} type="button" disabled={busy || resendIn > 0} onClick={() => void sendOtp()}>
                  {resendIn > 0 ? `Resend OTP in ${resendIn}s` : 'Resend OTP'}
                </button>}
                <button className={styles.back} type="button" disabled={busy} onClick={() => { setOtp(''); setChallengeId(''); goTo('start'); }}>
                  <ArrowLeft size={15} /> Edit mobile number
                </button>
              </form>
            )}

            {stage === 'details' && (
              <form
                key="details"
                className={`${styles.form} ${styles.detailsForm} ${profileStep === 'identity' ? styles.profileIdentity : styles.profileAddress}`}
                onSubmit={submitDetails}
                noValidate
              >
                <div className={styles.formIntro}>
                  <p>STEP 02 / CREDIT PROFILE</p>
                  <h2 id="form-title">A few more details.</h2>
                  <span className={styles.desktopLabel}>
                    PAN, DOB and address help match your report.
                  </span>
                  <span className={styles.mobileLabel}>
                    {profileStep === 'identity'
                      ? 'First, confirm your PAN and date of birth.'
                      : 'Now add your address and review consent.'}
                  </span>
                </div>
                <div className={styles.identityFields}>
                  <div className={styles.fieldGrid}>
                    <label className={styles.field}>
                      PAN number
                      <input
                        type="text"
                        autoCapitalize="characters"
                        placeholder="ABCDE1234F"
                        maxLength={10}
                        value={details.pan}
                        onChange={(event) =>
                          updateDetail(
                            'pan',
                            event.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, '')
                              .slice(0, 10)
                          )
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      Date of birth
                      <input
                        type="date"
                        autoComplete="bday"
                        value={details.dob}
                        onChange={(event) => updateDetail('dob', event.target.value)}
                      />
                    </label>
                  </div>
                </div>
                <div className={styles.addressFields}>
                  <label className={styles.field}>
                    Address
                    <input
                      type="text"
                      autoComplete="street-address"
                      placeholder="House / street / area"
                      value={details.address}
                      onChange={(event) => updateDetail('address', event.target.value)}
                    />
                  </label>
                  <div className={styles.fieldGrid}>
                    <label className={styles.field}>
                      City
                      <input
                        type="text"
                        autoComplete="address-level2"
                        placeholder="City"
                        value={details.city}
                        onChange={(event) => updateDetail('city', event.target.value)}
                      />
                    </label>
                    <label className={styles.field}>
                      State
                      <select
                        autoComplete="address-level1"
                        value={details.state}
                        onChange={(event) => updateDetail('state', event.target.value)}
                      >
                        <option value="" disabled>Select state / UT</option>
                        {Object.keys(STATE_CODE_BY_NAME).map((state) => (
                          <option key={state} value={state}>{state}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className={styles.field}>
                    Pincode
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="6-digit pincode"
                      maxLength={6}
                      value={details.pincode}
                      onChange={(event) =>
                        updateDetail('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                    />
                  </label>
                  <label className={styles.consent}>
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(event) => {
                        setConsent(event.target.checked);
                        setError('');
                      }}
                    />
                    <span>
                      I have read the{' '}
                      <a href="/score/terms-and-conditions" target="_blank" rel="noreferrer">
                        Terms
                      </a>{' '}
                      and{' '}
                      <a href="/score/privacy-policy" target="_blank" rel="noreferrer">
                        Privacy Policy
                      </a>
                      . I consent to a credit report request at the shown price{reportPrice === null ? '' : ` of ₹${reportPrice.toLocaleString('en-IN')}`}.
                    </span>
                  </label>
                </div>
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
                <button className={styles.primary} type="submit">
                  <span className={styles.desktopLabel}>Continue to payment</span>
                  <span className={styles.mobileLabel}>
                    {profileStep === 'identity' ? 'Continue to address' : 'Continue to payment'}
                  </span>
                  <ArrowRight size={18} />
                </button>
                <button
                  className={styles.back}
                  type="button"
                  onClick={() => {
                    if (
                      window.matchMedia('(max-width: 700px)').matches &&
                      profileStep === 'address'
                    ) {
                      setProfileStep('identity');
                      setError('');
                    } else {
                      goTo(otpPreviewEnabled ? 'otp' : 'start');
                    }
                  }}
                >
                  <ArrowLeft size={15} />
                  <span className={styles.desktopLabel}>Back to verification</span>
                  <span className={styles.mobileLabel}>
                    {profileStep === 'address' ? 'Back to PAN & DOB' : 'Back to verification'}
                  </span>
                </button>
              </form>
            )}

            {stage === 'confirmation' && (
              <div className={styles.form} aria-live="polite">
                <BadgeCheck size={52} color={paymentConfirmed ? '#278763' : '#712c7b'} />
                <div className={styles.formIntro}>
                  <h2 id="form-title">{paymentConfirmed ? 'Payment successful!' : 'Confirming your payment'}</h2>
                  <span>{paymentConfirmed ? (reportReady ? 'Your credit report is ready. Explore your insights in your dashboard.' : 'Your payment is confirmed. We are preparing your credit report. You do not need to pay again.') : 'Please wait while we securely check your payment with Cashfree.'}</span>
                </div>
                {error && <p className={styles.error} role="alert">{error}</p>}
                {reportReady ? <button className={styles.primary} type="button" onClick={() => window.location.assign('/score/dashboard?request_id=' + encodeURIComponent(requestId))}>Go to Dashboard <ArrowRight size={18} /></button>
                  : <button className={styles.primary} type="button" disabled={busy} onClick={() => finishOrder(requestId, orderId)}>{busy ? (paymentConfirmed ? 'Preparing your report...' : 'Checking payment...') : 'Check status again'}</button>}
                {!paymentConfirmed && !busy && <button className={styles.back} type="button" onClick={() => goTo('payment')}>Back to payment</button>}
              </div>
            )}
            {stage === 'payment' && (
              <div key="payment" className={styles.form}>
                <div className={styles.formIntro}>
                  <p>STEP 03 / PAYMENT</p>
                  <h2 id="form-title">Unlock your credit report.</h2>
                  <span>Your report and credit insights in one clear view.</span>
                </div>
                <div className={styles.paymentSummary}>
                  <div>
                    <FileSearch2 size={20} />
                    <span>Credit report &amp; insights</span>
                  </div>
                  <div>
                    <MapPin size={20} />
                    <span>
                      For {name.trim()} - +91 {mobile.slice(0, 2)}****{mobile.slice(-4)}
                    </span>
                  </div>
                  <div className={styles.priceLine}>
                    <span>Report price</span>
                    <span className={styles.priceAmount}>
                      <strong>{reportPrice === null ? 'Price unavailable' : `₹${reportPrice.toLocaleString('en-IN')}`}</strong>
                    </span>
                  </div>
                </div>
                <p className={styles.paymentNotice}>
                  <LockKeyhole size={18} /> Your report request requires your consent. The price is
                  shown upfront.
                </p>
                {error && <p className={styles.error} role="alert">{error}</p>}
                <button className={styles.primary} type="button" onClick={pay} disabled={!checkoutEnabled || !requestId || reportPrice === null || busy || Boolean(orderId)}>
                  {reportPrice === null ? 'Price unavailable' : `Pay ₹${reportPrice.toLocaleString('en-IN')}`} &amp; view report <ArrowRight size={18} />
                </button>
                {!checkoutEnabled && <p className={styles.testNotice}>Checkout and live report retrieval are not enabled in this build.</p>}
                {orderId && <p className={styles.testNotice}>Order {orderId} exists. Do not start another payment. If payment succeeded, verify it from the return link or contact support.</p>}
                {orderId && <button className={styles.back} type="button" disabled={busy} onClick={() => finishOrder(requestId, orderId)}>Check payment status</button>}
                {orderId && paymentSessionId && <button className={styles.back} type="button" disabled={busy} onClick={resumeCheckout}>Resume secure checkout</button>}
                {process.env.NODE_ENV === 'development' && (
                  <button
                    className={styles.back}
                    type="button"
                    onClick={() => {
                      addPreviewReport();
                      window.location.assign('/score/dashboard-preview');
                    }}
                  >
                    Skip payment - view sample dashboard (local only)
                  </button>
                )}
                <button className={styles.back} type="button" onClick={() => goTo('details')}>
                  <ArrowLeft size={15} /> Edit details
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
      <footer className={styles.footer}>
        <span>
          CreditTrust is a brand/platform owned and operated by Fin Coopers Tech India Private
          Limited.
        </span>
        <nav className={styles.footerLinks} aria-label="Legal policies">
          <a href="/score/privacy-policy">Privacy Policy</a>
          <a href="/score/refund-policy">Refunds &amp; Cancellation Policy</a>
          <a href="/score/terms-and-conditions">Terms &amp; Conditions</a>
        </nav>
      </footer>
    </main>
  );
}
