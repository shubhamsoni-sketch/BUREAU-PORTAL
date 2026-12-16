# Score release - 2026-12-16

## Scope
Score customer journey, isolated OTP/payment/report storage, approved PDF renderer, admin B2C report/payment visibility and admin Score Pricing. Deploy only bureau-portal from synchronized main. Domain: score.credittrust.in; DNS was added by the owner and Vercel reported Valid Configuration.

## Configuration
- Applied migrations: 20261216095521_score_service_settings, 20261216095523_score_report_flow, 20261216133443_score_sms_otp.
- Production: SCORE_SMS_USERNAME/PASSWORD/SENDER/TEMPLATE_ID/ENTITY_ID, SCORE_OTP_SECRET, SCORE_SESSION_SECRET, SCORE_SMS_ENABLED and NEXT_PUBLIC_SCORE_SMS_ENABLED.
- SCORE_PUBLIC_URL=https://score.credittrust.in. SCORE_CHECKOUT_ENABLED and NEXT_PUBLIC_SCORE_CHECKOUT_ENABLED enable checkout. NEXT_PUBLIC_SCORE_OTP_ENABLED=false; production has no demo/skip path.
- Existing SCORE_CASHFREE_CLIENT_ID/SECRET and CIBIL_V1_DTC_PUBLIC_KEY/SECRET_KEY remain server-side. Never expose or commit them.
- Admin price route: /admin-score-settings. Price defaults to INR 99 and is read again on the server for every new order. Saved orders retain their price.
- Webhook: https://score.credittrust.in/api/score/webhook/cashfree. Orders carry notify_url. Dashboard webhook configuration and actual delivery need confirmation after launch.

## Verification
- 13 mocked route integration tests pass.
- Security tests cover signed mobile proofs, provider business acceptance and signed webhook amount/idempotency checks.
- Database OTP lifecycle assertions pass in a transaction that was rolled back.
- Direct provider SMS delivery was previously confirmed by owner. This is not yet portal end-to-end verification.

## Acceptance still required
- Owner enters real OTP; verify return login and saved report access.
- Owner completes one payment; verify Cashfree allowlisting/credential acceptance, webhook and return reconciliation.
- With consent, verify live CIBIL result, dashboard mapping and customer/admin PDF download.
- Verify mobile/desktop UI, no-hit and large-report PDF rendering on the production runtime.
- No claim that payment or live bureau end-to-end verification has occurred before these checks.

## Recovery
Disable SCORE_CHECKOUT_ENABLED to stop new orders. Do not delete payment/report records, automatically repeat unknown bureau outcomes, or ask a paid customer to pay again. Existing host/domain routing is unchanged except the new Score host root rewrite.

Local production build and subsequent TypeScript check passed on 2026-12-16 before release. Test suites passed; live gateway/provider acceptance is still pending.

## Production deployment result - 2026-12-16
- Source commit a2593950936e28b411a15b9100ecdb33be8638dd, deployed from clean main equal to origin/main.
- Vercel deployment dpl_38iTsb8KeR5XUnaLRs5JJoSMMnQf READY. https://score.credittrust.in returns 200 with the new Score journey.
- Public price returns INR 99. New-session status returns new. Protected download/admin pricing return 401. Production dashboard-preview returns 404. Legal page, admin pricing page, partner login and Hub returned 200 (reachability checks, not complete regression tests).
- Live OTP request through the customer UI was accepted and the page advanced to OTP entry. User receipt/verification not yet confirmed for this request.
- Invalid OTP inputs return 400; cross-origin send 403; unsigned webhook and unauthenticated order/generate requests 401.
- No real payment or live bureau request was performed. Cashfree checkout/allowlisting, webhook delivery, paid report generation and actual PDF download still need owner acceptance testing.

### Post-release fixes
- Dynamic measured PDF account pagination with reserved note/footer and full lender text.
- Explicit payment-success screen and dashboard CTA, scoped report-status polling.
- Dashboard logout and fresh-tab OTP entry; saved-report entitlement unchanged.
