# Worklog

## Report repayment-history page utilization (local, not deployed)

- Reviewed owner-supplied CTREPORT.pdf: repayment-history continuation pages frequently held only one account despite ample space.
- Removed estimated pre-grouping before measured browser pagination. One ordered stream now flows through the existing rendered-height paginator, preserving footer clearance, bucket splitting, IDs and page numbering.
- Added scripts/test-approved-report-pagination.cjs: synthetic empty, single, oversized-history, 42-account and 100-account cases; checks source bucket/ID preservation, overflow and avoidable inter-page gaps.
- In the 42-account fixture, history pages decreased from 15 to 10, preserving 927 buckets; the 100-account fixture decreased from 37 to 25, preserving 2250 buckets. Visually reviewed a generated history sheet.
- No live bureau requests, production deployment or modification of the customer's original PDF. Actual report regeneration requires its saved source JSON. Full application build not run for this scoped layout change.

Keep this file updated for meaningful changes. Add newest entries at the top.

## 2026-12-16 - Score production release preparation

- Added separate Smartping SMS OTP send/verify routes, HMAC-only challenges, one-time consumption, cooldown/attempt limits and stable verified-mobile identities. Production cannot use demo OTP or skip payment.
- Applied score_sms_otp migration 20261216133443. SQL assertions covered wrong/expired/consumed codes, cooldown and cross-session identity reuse inside a rolled-back transaction; no test records remain.
- Added signed Cashfree webhook reconciliation with authoritative amount/currency/customer checks and no status downgrade on duplicate events. Order notify URL points to the Score webhook. Browser return still verifies payment before generating the report.
- Fixed fresh-report navigation and added State/UT selection with existing responsive sizing. State remains required by the journey submission checks (not hidden-step browser validation).
- Included Chromium binaries and logo in Score/admin PDF route tracing. Other PDF behavior preserved.
- Smartping, Score signing secrets and Score-specific public URL/feature flags configured for the next production deployment. Existing gateway/CIBIL credentials retained; no unrelated DNS records changed.
- Mock route tests and security tests pass. Live payment, bureau pull and end-to-end SMS verification remain owner acceptance checks after deployment.
## 2026-12-16 - Score route integration tests

- Added scripts/test-score-flow.cjs, executing actual TypeScript route handlers with an in-memory database and mocked Cashfree, bureau and PDF dependencies. Network calls are blocked.
- Covered admin auth/price validation, price changes, mobile-verification gate, repeat order rejection, payment amount mismatch/pending/paid states, report session checks, saved report reuse and private owner-only PDF download.
- These are mocked route checks, not browser UI, real PDF rendering, production DB integration or Cashfree sandbox verification. No production price/data or checkout flags changed.

## 2026-12-16 - Score database migrations applied

- Applied score_service_settings (20261216095521) and score_report_flow (20261216095523) to project qoseffoyxasnqqdrcesb; aligned local migration filenames with remote history.
- Verified default INR 99 pricing, all three tables, indexes, awaiting_verification status and nullable mobile_verified_at. RLS enabled; anon/authenticated direct access denied; service_role read/write granted.
- Request/payment tables remain empty. No existing B2C/API Hub tables, checkout flags, payment transactions or bureau calls changed. Application deploy and end-to-end tests remain pending.

## 2026-12-16 - Score release integration (local, not deployed)

- Isolated Score Cashfree credentials from the existing B2C payment flow so adding Score production keys cannot activate the older checkout.
- Integrated the isolated Score journey, admin price, payments and report records into a clean `origin/main`-based worktree; left unrelated production modules unchanged.
- Replaced the truncated Score PDF download with the approved full-account report renderer for both customer and admin downloads.
- Kept local demo OTP `123456` for UI review. New requests remain `awaiting_verification`; checkout and report generation require a server-recorded mobile verification, so demo OTP cannot authorize a live charge or bureau pull.
- Build and type-check passed. No migration, live payment, live bureau request, push or production deploy was performed. Separate OTP integration and target Vercel team access remain release blockers.

## 2026-11-25 - Detailed Consumer CIR layout for oversized saved reports

- Updated the large-report PDF fallback to follow the existing Consumer CIR section hierarchy, yellow heading and blue section details.
- Added account payment-history dates, full saved payment history, summary balances and enquiry details without re-pulling bureau data. Normal-sized reports still use the existing HTML template.

## 2026-11-24 - Authenticated report download handoff

- Confirmed the saved large report PDF endpoint returned HTTP 200 on the live partner domain, but the browser did not save a file.
- Kept the temporary authenticated-download blob URL valid for 60 seconds after the click instead of revoking it immediately, avoiding a browser download race for generated PDFs.

## 2026-11-24 - Large report PDF production font packaging

- A live partner retry reached the new large-report renderer but returned HTTP 500 because Vercel omitted PDFKit's standard Helvetica font modules from its function bundle.
- Explicitly register the two Helvetica font modules used by the renderer so Next includes them in the deployment; no report data, access rule, or wallet flow changed.
- A follow-up live retry exposed PDFKit's CommonJS import requiring an ES module on Vercel. Switched the renderer back to PDFKit's ES-module entry while retaining explicit font registration.

## 2026-11-24 - Large bureau report PDF download fix

- Reproduced a partner report PDF failure and confirmed Vercel function out-of-memory and 60-second timeout logs for a report with 3,398 accounts and 351 enquiries.
- Added a lightweight PDFKit renderer for oversized reports; smaller reports keep the existing Chromium-based PDF layout. The large-report PDF includes every account and enquiry, with core consumer, contact, summary, and payment-history fields.
- Kept report access checks and stored bureau data unchanged; no new bureau pull or wallet debit occurs.
- Verified production build and type-check. A synthetic 3,398-account/351-enquiry PDF generated in seconds and produced a valid 351-page PDF.

## 2026-11-18 - Admin and partner portal subdomain entry points

- Routed the root of `admin.credittrust.in` to the existing admin login and the root of `partnerportal.credittrust.in` to the existing partner login.
- Kept the existing `credittrust.in/admin` and `credittrust.in/partner-login` paths as fallbacks during domain and DNS verification; no auth or API behavior changed.

## 2026-11-16 - Loan website policy refresh

- Restyled CreditTrust's Privacy, Terms and Refund pages to use the current loan-website header, footer, logo and light purple/gold design; aligned Contact copy with loan enquiries.
- Reworked public policy copy around loan enquiries, lender decisions, consent, CreditTrust-paid services and lender/third-party payment boundaries, using Rupiqa's loan-assistance policies as a reference while retaining CreditTrust's existing refund request and processing timelines.
- Prevented a shared admin-data 401 from redirecting logged-out visitors away from the public Contact and policy pages.

## 2026-11-16 - CreditTrust public contact and policy navigation

- Added a dedicated CreditTrust Contact page with the existing support email, company address, clear Fin Coopers Tech India Private Limited ownership statement, and direct links to Privacy, Terms and Refund policies.
- Added Contact, Privacy Policy, Terms & Conditions and Refund Policy navigation to the new-site footer, plus Contact access in the new-site header and legacy public footers.
- Kept CreditTrust's existing detailed legal policies rather than replacing them with Rupiqa's shorter loan-assistance wording; surfaced the parent-company relationship at the top of each legal page and linked grievance support to Contact.
- Allowed `/contact` as a public route so visitors can open it without an admin or partner session.

## 2026-11-11 - Developer - Public Personal Loan Guard Fix

- Added the new Instant Personal Loan route to the public-path allowlist after live smoke testing exposed an unintended partner-login redirect. Existing protected routes remain unchanged.

## 2026-11-11 - Developer - CreditTrust Loan Website Release Candidate

- Promoted the local loan-hero design to the public homepage with matching About and Instant Personal Loan pages and assets.
- Scoped the new homepage and About view to `credittrust.in` and `www.credittrust.in`; other Vercel aliases retain their prior landing/About views.
- Prevented unauthenticated background admin requests from redirecting public website/demo pages to partner login; protected admin and partner paths keep their existing behavior.
- Kept existing admin, partner, API, CIBIL, and report code unchanged.
- Kept the Apply journey explicitly demo-only: no SMS, no submitted application, and no real-data claim. The journey remains noindex.
- Built and type-checked the candidate. Local production-server host checks returned 200 for both domains; the new site appeared only on `credittrust.in`, while `portal.credittrust.in` retained the legacy views.
- Production release requires a clean `main` checkout and live smoke checks.

## 2026-11-11 - Developer - Fintech Dashboard Label

- Renamed the Fintech workspace landing navigation and page title from Overview to Dashboard.
- Kept `/admin-fintech` as the entry route, so existing admin links continue to work.

## 2026-11-11 - Developer - Standalone Fintech Workspace Shell

- Moved Fintech out of the shared admin layout into its own full-height shell with dedicated desktop and mobile navigation.
- Added separate Overview, Lenders, Loan Products, Enquiries, Offers, Integrations, and Consent/Audit pages. The main admin Fintech link remains the entry point.
- All pages clearly identify backend-dependent areas as pending; no lender or customer data is fabricated.
- `npm run build -- --no-lint` and `npm run type-check -- --pretty false` passed.

## 2026-11-11 - Developer - Fintech Admin Release Candidate

- Added an admin-only Fintech workspace and sidebar entry for lender onboarding, products, enquiries, offers, integrations, and consent/audit planning.
- Kept customer-facing preview routes and backend integrations out of this scoped candidate.
- `npm run build -- --no-lint` and `npm run type-check -- --pretty false` passed.
- Aligned runtime files with the current production deployment before release. The Vercel preview build is Ready, and its only runtime source differences from production are the Fintech page, admin guard entry, and sidebar entry.
- Verified the Fintech, existing CIBIL V1 DTC, and admin dashboard routes return HTTP 200 on the preview deployment. Production deployment follows from `main` after this verification.

## 2026-10-23 - Developer - Partner Login Reload Loop

Summary:

- Prevented the globally mounted admin provider from calling the admin-only partners endpoint on public and partner pages.
- Limited automatic auth clearing to unauthorized calls that actually carried a bearer token; a 403 permission denial no longer signs out the partner, and login routes do not redirect to themselves.
- Investigated production request logs showing repeated admin-partners-list 401 responses alongside partner-login reloads.

Verification:

- `npm run build -- --no-lint`, `npm run type-check -- --pretty false`, and `git diff --check` passed.
- Production release and authenticated partner-login verification pending.

## 2026-10-20 - Developer - Bridge Admin Data Accuracy

Summary:

- Connected the Bridge admin Requests view and overview count to the persisted, Bridge-client-scoped API usage ledger, including request and response JSON inspection/download.
- Removed placeholder SLA, stale endpoint/response examples, fake certificate CN fallback, and misleading security/status labels; distinguished the UAT sample from saved customer responses.
- Kept live credits sourced from the backend wallet and stopped client autosave from resubmitting stale UAT credits or overwriting certificate status and notification-routing metadata.

Verification:

- `npm run build -- --no-lint`, `npm run type-check -- --pretty false`, and `git diff --check` passed.
- Local admin API data check could not run because this checkout has no Supabase admin credentials; authenticated production UI check remains necessary after deployment.

## 2026-09-26 - Developer - Production Branch Alignment And Lead Finder Stability

Summary:

- Restored Lead Finder route, APIs, sidebar entry, and admin guard protection on the branch that was actually deploying to production.
- Aligned `origin/main` to the live production source commit so future agents do not build on a stale branch.
- Created remote backup branch `backup/main-before-prod-unify-20260926-180700` before updating `main`.
- Added production deployment rules to `AGENTS.md`, `PROJECT_HANDOFF.md`, and `README.md`: deploy production from `main` only.

Verification:

- `npm run build` passed.
- `npm run type-check` passed.
- `https://credittrust.in/admin-lead-finder` returned HTTP 200.
- Browser verification showed Lead Finder loaded with KPI cards, sidebar entry, filters, and table data.

## 2026-09-26 - Developer - Email Campaign Inline Image Upload Fix

Summary:

- Fixed Save Draft failures caused by sending inline promotional images as large base64 JSON payloads.
- Uploads the promotional image to the existing marketing-assets storage path first, then embeds the public image URL in the email body.
- Improved frontend API error parsing so plain text server errors show as readable messages instead of JSON parser errors.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build.

## 2026-09-26 - Developer - Generic Email Attachments

Summary:

- Replaced the specific Excel attachment control with one generic multi-file attachment button.
- Allows multiple attachments in any file format while keeping promotional image as inline body content.
- Added removable attachment chips in the campaign composer.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build.

## 2026-09-26 - Developer - Inline Promotional Email Image

Summary:

- Changed the campaign image picker from a Resend attachment to an inline promotional image rendered inside the email body.
- Kept Excel/document upload as the only file attachment option for campaigns.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build.

## 2026-09-26 - Developer - Email Marketing Import And Attachments

Summary:

- Added Excel/XLSX and CSV file import on the Email Campaigns contacts screen.
- Added direct lead-funnel import from CRM leads, B2C report requests, and promotion leads into email marketing contacts.
- Added campaign attachment controls for one Excel/document attachment and one image attachment.
- Wired stored campaign attachments into Resend campaign sends.
- Improved contact import source tagging and server-side validation.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build.

## 2026-09-26 - Developer - Admin Email Marketing Module

Summary:

- Added an `Email Campaigns` tab under the admin Marketing sidebar group.
- Added a protected `/admin-email-campaigns` page with campaign drafting, contact CSV import, inbox/reply threads, and Resend configuration visibility.
- Added admin APIs for contact import, campaign creation, campaign send, marking inbound messages read, and replying from the admin panel.
- Added a Resend inbound webhook route for `email.received` events with optional `RESEND_WEBHOOK_SECRET` signature verification and reply-thread matching by message headers.
- Added Supabase migration tables for email marketing contacts, campaigns, and messages.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build.
- Local dev server started on `http://localhost:4028`; `/admin-email-campaigns` returned HTTP 200 and compiled cleanly. Browser session showed the existing protected admin auth spinner because no admin session was present.

## 2026-09-05 - Developer - B2C Credit Intelligence Dashboard

Summary:

- Added a session-protected Credit Intelligence experience for each completed B2C report.
- Added a server-side analytics layer that derives score factors, account performance, DPD history, utilisation, enquiries, risk flags, insights, and action plans from the saved raw bureau JSON.
- Kept sensitive customer values masked in the customer dashboard while preserving the complete raw provider response in the existing B2C request record.
- Added a direct handoff from the report-success screen to the new intelligence dashboard, without changing OTP, payment, bureau generation, or PDF download flows.

Verification:

- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.
- `npm run type-check -- --pretty false` passed.
- No OTP, payment, prefill, or live bureau request was made during verification.

## 2026-08-31 - Developer - Live B2C Financial Report Journey

Summary:

- Replaced the demo B2C report form with mobile consent, WhatsApp OTP, Cashfree payment, mobile prefill confirmation, live bureau generation and PDF download.
- Added signed request sessions, OTP hashing/rate limits, payment verification, an atomic bureau-generation lock and complete consent/payment/download metadata.
- Added Cashfree and WhatsApp OTP production configuration documentation.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.
- No paid bureau call was made during verification.

## 2026-06-26 - Developer - CRM User Login And Role Enforcement

Summary:

- Added CRM auth user provisioning from Team Management with temporary password generation.
- Added CRM password reset flow for existing team members.
- Added `/api/crm/me` so CRM layout/sidebar can load the logged-in user's real role and module permissions.
- Added backend permission guards for team, leads, lenders, eligibility, credits, and file process actions.
- Extended CRM scoping to resolve team users through auth metadata `crm_partner_id`.

Verification:

- `npm run type-check -- --pretty false` passed.

## 2026-06-25 - Developer - Partner Scoped CRM Store

Summary:

- Added CRM scope resolution so CRM APIs can resolve the logged-in partner from Supabase auth and store data per partner.
- Moved leads, team, lenders, eligibility reports, and file applications away from the hardcoded global CRM store for authenticated partners.
- Added `crmFetch` so CRM pages send the current Supabase session token to CRM APIs.
- Kept the old demo store as a fallback when CRM pages are opened without a partner session.

Verification:

- `npm run type-check -- --pretty false` passed.

## 2026-06-25 - Developer - Link CRM Setup To CreditTrust Admin Data

Summary:

- Added `/api/crm/context` to resolve the active CreditTrust partner and return admin-managed onboarding data in one response.
- Wired CRM Setup to show the existing admin partner profile, wallet ledger, invoices, agreement, and commercials.
- Removed the standalone CRM credit-add flow from Setup display so wallet, invoice, and agreement remain controlled by CreditTrust admin.

Verification:

- `npm run type-check -- --pretty false` passed.

## 2026-06-25 - Developer - Setup Onboarding Tabs

Summary:

- Simplified CRM Setup to a single Onboarding Setup module.
- Added simple tabs inside Onboarding Setup for DSA Profile, Wallet Management, Invoice & Accounting, and Agreement.
- Removed Access Control and Bureau Setup cards from the Setup page to avoid overlapping with existing CRM settings/navigation.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-25 - Developer - Simplify CRM Setup Layout

Summary:

- Removed nested tab/section switching from CRM Setup.
- Converted setup into a single scrollable control page with DSA Profile, Wallet Management, Wallet Ledger, Invoice & Accounting, Agreement, Access Control, and Bureau Setup sections.
- Kept existing add credits, ledger, and invoice display behavior intact.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-25 - Developer - CRM Setup Onboarding Sections

Summary:

- Restructured CRM Setup into Setup tabs for Onboarding, Access Control, and Bureau Setup.
- Moved wallet credits, ledger, invoices, accounting, DSA profile, and agreement into the Onboarding section.
- Preserved existing eligibility credit add and invoice generation flow inside Wallet Management.
- Added clear placeholders for admin-linked DSA profile and agreement state until partner-scoped workspace data is wired.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-25 - Developer - CRM Team Roles And Permissions

Summary:

- Added CRM team member model with Admin, Manager, DSA Agent, Ops Executive, and Accounts roles.
- Added module permission matrix for dashboard, leads, eligibility, lender selection, file process, setup, reports, and team management.
- Added `/api/crm/team` for team CRUD, status toggles, deletion guard, and CRM store persistence.
- Updated Team Management UI to load/save real team data and manage module-level access.
- Added role preview so the CRM sidebar/topbar can show navigation based on selected user permissions.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-25 - Developer - File Document Checklist

Summary:

- Added application-level document checklist metadata for File Process.
- Added document upload status, verification, rejection, and missing-state updates.
- Added document readiness counts in the File Process table and detail panel.
- Blocked file submission until required documents are verified.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Demo Lender Eligibility Seed

Summary:

- Added a CRM backend seed action for a demo eligibility report with lender matches.
- The seeded demo lead appears in Eligibility Checked Leads and can be sent to the lender queue for flow testing.
- Demo data is idempotent so repeated seeding updates the same demo lead/report instead of creating duplicates.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Show Lender Eligibility In Reports

Summary:

- Persisted matched lender recommendations with each CRM eligibility report.
- Added lender match visibility to Eligibility Checked Leads and Eligibility Reports.
- Added a checked-lead Send to Lender action so eligible leads can be pushed to the lender queue after the report is reviewed.
- Added lender eligibility details in the report drawer.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Embed Eligibility Reports In Checker

Summary:

- Removed the right-side Queue Summary panel from CRM Eligibility Checker so the lead table can use full width.
- Added top sub-tabs inside Eligibility Checker for Lead Queue and Eligibility Reports.
- Embedded the existing Eligibility Reports screen inside the checker tab while keeping the direct reports route available.
- Removed Eligibility Reports from the main CRM sidebar so reports are managed inside Eligibility Checker.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Scalable Eligibility Lead Queue

Summary:

- Reworked CRM Eligibility Checker queue from lead cards into a table layout suitable for large bulk-uploaded lead lists.
- Added queue tabs for Pending Leads and Eligibility Checked Leads with counts, search, sticky table headers, and row-level actions.
- Added Run Eligibility action directly on pending lead rows so a lead can be checked without first opening a card.
- Added checked-lead rows with result summary and View Report action so completed checks move out of the pending queue.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Lead Queue Eligibility Flow

Summary:

- Added a CRM leads backend store behind `/api/crm/leads` so lead capture, queue state, and lender submissions persist with the CRM data.
- Simplified Add Lead to basic inquiry fields only: customer, mobile, city, product, amount, source, assignment, follow-up, and notes.
- Added a Pending Leads queue inside Eligibility Checker so agents can select leads one-by-one and run mobile/full-details eligibility.
- Updated eligibility checks to mark selected leads as eligibility done and added a lender submission action that creates a loan application queue entry.
- Wired Loan Application Tracking to read submitted applications from the CRM store while keeping the existing UI layout intact.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Hide Internal Eligibility Workflow Copy

Summary:

- Removed internal implementation wording from CRM Eligibility Checker UI.
- Replaced public-facing copy that mentioned mobile prefill, bureau payload building, background processing, CIBIL response, and FOIR with neutral eligibility language.
- Kept backend flow unchanged while making the UI suitable for agents/customers.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder npm run build` passed.

## 2026-06-24 - Developer - Lender Policy Form Upgrade

Summary:

- Reworked the Add/Edit Lender modal into a visible policy setup form while keeping the same CRM design language.
- Split lender setup into Basic Information, Products & Coverage, Eligibility Policy Rules, and Commercials & Operations.
- Added minimum loan amount as a matching rule and surfaced policy context directly inside the form.
- Updated lender matching so minimum loan amount is enforced along with score, income, FOIR, tenure, max loan, product, and state rules.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder npm run build` passed.

## 2026-06-24 - Developer - CRM Lender Policy Engine

Summary:

- Added a CRM lender policy store behind `/api/crm/lenders` so lender changes persist in the CRM backend.
- Kept the existing Lender Management UI shape while wiring list load and add/edit save to the backend.
- Added lender policy fields for minimum income and state coverage alongside existing score, FOIR, tenure, amount, ROI, and product rules.
- Updated CRM Eligibility Checker so matched lenders come from configured lender rules instead of hardcoded lenders.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder npm run build` passed.

## 2026-06-23 - Developer - Two Mode CRM Eligibility Checker

Summary:

- Split CRM Eligibility Checker into two flows: mobile-only advanced bureau pull and full-details lender eligibility.
- Added mobile-only flow that runs Bureau Advanced / Mobile Prefill internally, builds the CIBIL payload, and then calls Bureau Standard.
- Updated full-details flow to accept first name, last name, mobile, DOB, PAN, address, pincode, state, and gender before calculating FOIR and matched lenders.
- Kept all CRM eligibility checks on eligibility credits with report history and wallet ledger deduction.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-06-23 - Developer - CRM Setup Credits And Tools Cleanup

Summary:

- Moved CRM eligibility credits out of the main navigation and into a new `/crm/setup` section.
- Added setup tabs for Eligibility Credits, Wallet Ledger, and Invoices so recharge, usage, and billing history live together.
- Extended the CRM eligibility backend store with credit transactions and invoice records.
- Cleaned the sidebar Tools group so it only contains Eligibility Checker and EMI Calculator.
- Added `/crm/emi-calculator` as the direct EMI route and kept old `/crm/tools` and `/crm/eligibility-credits` routes as redirects.

Verification:

- `npm run type-check -- --pretty false` passed.

## 2026-06-23 - Developer - DSA CRM Zip Integration And Eligibility Backend

Summary:

- Replaced the earlier custom `/crm` shell with the provided DSA CRM UI from `dsa_crm.zip`.
- Mounted the CRM under `/crm` with zip routes for dashboard, lead management, loan tracking, lender management, team management, tools, reports, eligibility check, eligibility reports, and eligibility credits.
- Kept the provided CRM UI structure intact while isolating its shared components under `src/crm`.
- Added `/api/crm/eligibility-check` backend with CRM eligibility credits, report persistence, and Bureau Standard API Hub integration.
- Wired Eligibility Check to call the backend and Eligibility Reports/Credits to read from the CRM store.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-06-02 - Developer - Prefill Payload Mapping Fix

Summary:

- Updated Bureau Advanced prefill mapping to support Gridlines responses shaped as `data.personal_data` as well as `data.data.personal_data`.
- Fixed PAN extraction from `document_data.pan[].value` and address extraction from `personal_data.address[]` for both admin testing and client Advanced API calls.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-06-02 - Developer - Admin Advanced Bureau Test Flow

Summary:

- Updated Admin API Hub testing for Bureau API Advanced so the admin test runs Mobile Prefill first, builds the Jaadugar CIBIL payload, then calls Bureau API Standard.
- The admin test response now returns the final CIBIL stage/result instead of stopping at the raw prefill response.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-05-31 - Developer - Bureau API Routing Guard

Summary:

- Routed generic `POST /api/v1/bureau` requests through the Bureau API Standard handler.
- Routed generic `POST /api/v1/bureau-advanced` requests through the Bureau API Advanced handler so clients receive the final CIBIL response instead of the raw prefill response.
- Added a guard so the Bureau Standard endpoint only accepts keys generated for the standard bureau product.
- Updated client docs so `/api/v1/bureau` and `/api/v1/bureau-advanced` are the primary handover endpoints.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-05-30 - Developer - Client Bureau API Documentation

Summary:

- Added a Docs tab in Admin API Hub with client-ready documentation for Bureau API Standard and Bureau API Advanced.
- Added copyable client endpoints, headers, payloads, cURL examples, response shapes, and field rules for the CreditTrust reseller flow.
- Added repo documentation files for Standard and Advanced so client handover material stays versioned with the portal.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-05-30 - Developer - Jaadugar Bureau Payload Contract

Summary:

- Switched Bureau API Standard to forward CreditTrust requests to the Jaadugar CIBIL master API using `firstName`, `lastName`, `dob`, `gender`, `pan`, `mobile`, `address`, `state`, and `pincode`.
- Updated Bureau API Advanced so Mobile Prefill runs first, then maps the best reported address, PAN, DOB, gender, and full state name into the same Jaadugar payload contract.
- Updated API Hub defaults and the parked client-portal plan so admin tests and future client docs use the new payload rules instead of old CIBIL code fields.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-05-28 - Developer - Simplified API Hub Reseller Flow

Summary:

- Replaced the overbuilt API Hub flow with a simple admin control panel for APIs, clients, API keys, credits, and usage.
- Added multi-API admin creation with quick API templates for Bureau, PAN, Aadhaar, and Name Fetch so future vendor APIs can be configured from the same section.
- Split Bureau into Standard and Advanced products: Standard accepts full CIBIL payloads, Advanced accepts mobile-first requests and runs Mobile Prefill before the Bureau hit.
- Added `consent: true` validation to Bureau Standard and Advanced so the final CIBIL request carries captured customer consent.
- Added a lightweight API Hub store that keeps the Jaadugar/master API token internal and exposes only CreditTrust-generated client keys.
- Updated `POST /api/v1/cibil/consumer-score` to validate a CreditTrust `x-api-key`, check client credits, call the configured master Bureau API, deduct per-hit credits on success, and log masked usage.
- Added `POST /api/v1/cibil/mobile-prefill` for Bureau API Advanced using the configured Gridlines Mobile Prefill API and the configured Bureau API Standard.
- Added standalone `Mobile Prefill API` as an independent API Hub product with `POST /api/v1/mobile-prefill`.
- Added generic `POST /api/v1/{apiCode}` reseller proxy for future APIs that do not need the Bureau-specific request validation route.
- Parked the separate client-facing API portal plan in `docs/tasks/api-client-portal-plan.md` for later work.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run build` passed.

## 2026-05-26 - Developer - API Hub Control Plane MVP

Summary:

- Added API Hub database foundation for reseller clients, products, hashed API keys, wallets, transactions, usage logs, and gateway settings.
- Added admin `/admin-api-hub` section for onboarding clients, generating sandbox/live keys, adding demo credits or live balance, and reviewing usage.
- Added client-facing `POST /api/v1/cibil/consumer-score` endpoint with `x-api-key` auth, sandbox demo responses, live gateway pass-through, wallet deduction, and masked usage logging.
- Added API Hub to the admin sidebar and admin route guard.
- Refined the API Hub admin screen into a long-term product catalog model with `Control Panel` heading, `APIs` tab, `Bureau API` as the first active product, planned API placeholders, product-specific key generation, wallet section, and sandbox test console.
- Reworked API Hub around vendor/master API configuration first: Bureau API can store gateway endpoint, method, auth header, secret token, request template, and direct admin test response; client keys can then be generated against the configured API. Wallet/credits are no longer part of the active flow.

Verification:

- `npm run type-check -- --pretty false` passed.
- `npm run build -- --no-lint` passed with placeholder Supabase env values for local build verification.

## 2026-05-19 - Developer - Login Role Switch And Logout Fix

Summary:

- Fixed partner login opening the admin area when an admin session was already active.
- Fixed admin login opening the partner area when a partner session was already active.
- Strengthened logout to clear Supabase auth state, reset the browser client, remove persisted auth tokens, and refresh after redirect.
- Updated login submission handling so wrong-role credentials are signed out and kept on the intended login page.

Verification:

- `npm run type-check -- --pretty false` passed.
- `npm run build -- --no-lint` passed with placeholder Supabase env values for local build verification.

## 2026-05-19 - Developer - Real Bureau API Payload Scaffold

Summary:

- Prepared `/api/pull-bureau-real` to build and send the confirmed real CIBIL payload through configurable `BUREAU_API_URL`.
- Added `BUREAU_API_AUTH_TOKEN` support with configurable auth header name; current Fincooper API expects `token`.
- Kept demo partner behavior unchanged.
- Added safe live-response handling so wallet deduction and report persistence happen only after a successful JSON response with a valid score.
- Updated the real CIBIL task doc with endpoint test results, env configuration, and remaining provider confirmations.

Verification:

- `npm run type-check -- --pretty false` passed.
- `npm run build -- --no-lint` passed with placeholder Supabase env values for local build verification.

## 2026-05-14 - Developer - Credit Trust Favicon Update

Summary:

- Replaced the old browser favicon with Credit Trust mark-based favicon assets.
- Added SVG, 32x32 PNG, Apple touch icon, 512px icon, and refreshed `/favicon.ico` fallback.
- Updated app metadata to use the new favicon paths with cache-busting query strings.

Verification:

- Generated favicon preview was visually checked for centered Credit Trust mark framing.
- `npm run build -- --no-lint` passed with placeholder Supabase env values for local build verification.
- `npm run type-check -- --pretty false` passed.
- Committed and pushed to `main` (`b613d40`), deployed to Vercel production, and verified live HTML references the `?v=2` favicon assets with `/favicon.ico` and `/favicon.svg` returning HTTP 200.

## 2026-05-14 - Developer - Landing Nav Security Link Removal

Summary:

- Removed the unused `Security` button from the landing header navigation.
- Added payment-gateway compliance contact details to the landing footer, including company address and mobile number below the existing support email.
- Kept the underlying trust/security landing section unchanged for page content continuity.
- Noted the owner preference to keep markdown logs updated after future pulls and deploys.

Verification:

- `npm run build -- --no-lint` passed with placeholder Supabase env values for local build verification.
- `npm run type-check -- --pretty false` passed.
- Committed and pushed to `main` (`2c07241`), then deployed to Vercel production and verified `https://credittrust.in/` shows the footer address/mobile and no longer shows the `Security` nav link.

## 2026-05-13 - Developer - About Us Landing Page Update

Summary:

- Reworked `/about` with the provided CreditTrust company overview and mission copy.
- Kept the page aligned with the current dark landing website theme.
- Added `About Us` to the landing footer links while keeping it out of the header navigation.

Verification:

- `npm run build -- --no-lint` passed with placeholder Supabase env values for local build verification.
- `npm run type-check -- --pretty false` passed.
- Pushed to `main` to trigger the configured GitHub/Vercel deployment flow.

## 2026-05-12 - Developer - Customer Journey Form UI Compacting

Summary:

- Reduced oversized customer journey form containers, inputs, OTP field, buttons, and helper chips on `/get-my-report`.
- Added consistent compact input/select/textarea styling with subtle focus states.
- Tightened the mobile verification and details screens so the journey feels cleaner and more premium.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.
- Local browser check confirmed the mobile, OTP, and details steps render with compact fields.

## 2026-05-12 - Developer - Footer Contact Cleanup

Summary:

- Removed the standalone Contact page route and Contact links from public navigation/footer areas.
- Added direct footer contact copy: `support@credittrust.in`.
- Removed unused footer social/web icon buttons.
- Added `Powered by Fincoopers Tech India Private Limited` to footer rights text.
- Replaced remaining Contact page CTAs with direct `mailto:support@credittrust.in` links.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Theme-Friendly Credit Trust Logo

Summary:

- Added separate Credit Trust logo variants for dark surfaces, light surfaces, and compact mark placements.
- Updated website/header/footer/login logo sizing to use a compact lockup without the tagline so it remains readable.
- Updated admin/partner sidebars to use the dark-surface logo when expanded and the compact mark when collapsed.
- Updated Supabase invoice branding migrations and live invoice settings to use the light-surface logo asset.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.
- Live Supabase invoice settings were updated to `/assets/images/credit-trust-logo-light.svg`.

## 2026-05-12 - Developer - Credit Trust Rebrand

Summary:

- Replaced the portal brand name from Insight/InsightIQ to Credit Trust across public pages, partner/admin UI, policies, metadata, notifications, and invoice defaults.
- Added the provided Credit Trust logo asset and wired it into shared logo usage, landing header/footer, partner program, customer journey, login screens, and sidebars.
- Updated live invoice settings to use Credit Trust Financial Services and the new logo.
- Added a Supabase migration to keep invoice branding reproducible for future environments.

Verification:

- Brand scan no longer finds Insight/InsightIQ/CIBILysis/app_logo references in source, package files, public assets, or migrations except generic lowercase insight variables/labels.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Gateway Compliance Policy Pages

Summary:

- Added public policy pages for Privacy Policy, Refund and Cancellation Policy, Usage Policy, and Terms and Conditions.
- Reworked About Us into a compliance-oriented company overview focused on consent, data protection, partner responsibility, and misuse prevention.
- Added policy links to public footers and allowed policy routes through the auth guard.
- Strengthened consent language in Terms, Privacy, and Usage policies for financial health report generation and authorized provider processing.
- Updated policy and About pages to use the current dark landing website theme instead of the old public-page theme.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Admin System Blueprint

Summary:

- Added `ADMIN_SYSTEM_BLUEPRINT.md` as a full rebuild guide for cloning the portal admin into another system.
- Covered tech stack, auth, Supabase schema, RLS patterns, backend APIs, admin/partner/B2C pages, business flows, provider integration pattern, deployment checklist, and suggested build order.

Verification:

- Documentation-only change. File was created and read back successfully.

## 2026-05-12 - Developer - B2C Admin Tracking Foundation

Summary:

- Added Supabase tables for B2C report requests and B2C payments with full customer data, actual PAN, consent state, payment state, and report/API fields.
- Added admin APIs for B2C report requests and B2C payments.
- Added customer journey persistence hooks so mobile, details, consent, payment, and generated demo report states can be tracked.
- Added B2C Reports to the admin sidebar and built the admin B2C reports screen.
- Added B2C tabs to Admin Payments and Customer Master so partner data remains separate from B2C customer data.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.
- Production Supabase migration was applied through SQL Editor.
- Live `/api/admin-b2c-reports` and `/api/admin-b2c-payments` return clean success responses.
- Live customer report request persistence was verified with a test mobile record.
- Cashfree and real report integration remain intentionally stubbed for the next phase.

## 2026-05-12 - Developer - Remove Early Payment Cues

Summary:

- Removed early price/payment hints from the customer report journey before the final payment step.
- Replaced "No price shown yet" and locked preview payment wording with privacy/value-focused language.

Verification:

- Removed early payment/price cues while keeping final payment step copy intact.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Customer Journey Public Route Fix

Summary:

- Added `/get-my-report` to the public route allowlist so the global auth guard does not redirect logged-in partners away from the customer journey.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - B2C Report Purchase Journey

Summary:

- Added a separate customer journey at `/get-my-report` for mobile OTP, value education, secure details, consent, final price reveal, demo payment, report preparation, and report view.
- Kept the price hidden until after OTP, benefits education, details, and consent.
- Added Cashfree-ready customer payment API stubs with demo fallback when Cashfree keys are not configured.
- Routed landing CTA buttons to the new customer journey.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.
- Built `/get-my-report` initial HTML does not contain upfront `₹199` or payment copy.

## 2026-05-12 - Developer - Public Landing Content Cleanup

Summary:

- Cleaned public/landing-linked copy so the website positions Insight as financial health analysis, not bureau report pulling.
- Updated metadata, Partner Program wording, partner application terms/header, features page copy, and integrations page labels.
- Left partner portal, admin portal, APIs, and internal route/table names unchanged.

Verification:

- `rg -i "cibil|bureau|credit report|pull|pulls|pulled|credit bureau|bureau data|bureau report" src/components/landing src/app/page.tsx src/app/home/page.tsx src/app/partner-program/page.tsx src/app/become-a-partner/page.tsx src/app/features/page.tsx src/app/about/page.tsx src/app/contact/page.tsx src/app/layout.tsx src/app/integrations/page.tsx` returned no matches.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Partner Hero Report Visual

Summary:

- Replaced the Partner Program hero journey preview with a neutral professional report visual.
- Removed intake steps, client names, workflow statuses, and public-facing journey/counter messaging from the hero card.
- Added score summary, insight tags, analysis signal tiles, and report-module progress lines.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Partner Hero Workspace Preview

Summary:

- Replaced the Partner Program hero counter grid with a more credible client journey preview.
- Added intake flow chips, consumer/commercial analysis tiles, and sample client workflow rows.
- Removed demo-credit style messaging from the public B2B hero.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - B2C Home And Dedicated Partner Page

Summary:

- Repositioned the main `/` and `/home` landing page around a B2C customer journey for creating a personal financial health report.
- Removed the embedded Partner Program section from the home page and changed the nav to link to `/partner-program`.
- Updated hero, journey, report preview, trust, footer, and CTA copy around individual report creation, credit score understanding, loan readiness, repayment insights, and improvement actions.
- Rebuilt `/partner-program` as a dedicated B2B page using the same dark landing theme, font scale, glass cards, teal/accent styling, and existing partner content.

Verification:

- `rg "CIBIL|Cibil|cibil|CibilCheck|cibilcheck" src/components/landing src/app/page.tsx src/app/home/page.tsx src/app/partner-program/page.tsx` returned no matches.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-12 - Developer - Matched Partner Program Landing Section

Summary:

- Added a new `PartnerProgramSection` to the public landing page.
- Reused old partner-program content themes: DSA/CA/advisor audience, Consumer Data, Commercial Data, Bulk Analysis, onboarding steps, and partner differentiators.
- Matched the new landing design system with dark background, glass cards, teal/accent colors, scoped animations, and existing CTA button styles.
- Added a `Partner Program` anchor in the public landing nav.

Verification:

- `rg "CIBIL|Cibil|cibil|CibilCheck|cibilcheck|Admin|/admin|emoji|ð" src/components/landing src/app/page.tsx src/app/home/page.tsx` returned no matches.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-11 - Developer - Hide Public Admin Landing Links

Summary:

- Removed visible Admin/Admin Login links from the public landing header, mobile menu, footer, and CTA section.
- Kept the `/admin` route unchanged so direct admin access still works.

Verification:

- `rg "Admin|/admin" src/components/landing src/app/page.tsx src/app/home/page.tsx` returned no matches.
- `rg "CIBIL|Cibil|cibil|CibilCheck|cibilcheck" src` returned no matches.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

## 2026-05-11 - Developer - Landing Hero Visibility Hotfix

Summary:

- Restored missing landing animation keyframes used by the imported hero section.
- Fixed the hero content staying invisible because animated elements were stuck at `opacity-0`.
- Restored orbit and scroll hint animations for the landing hero visual.

Verification:

- Live HTML already contained hero copy; issue was CSS animation visibility.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build regenerated `.next/types`.

## 2026-05-11 - Developer - Landing Page Replacement

Summary:

- Replaced the public `/` and `/home` landing experience with the design adapted from `PORTAL-LANDING-PAGE`.
- Preserved portal controls for `Partner Login`, `Admin Login`, and `Become Partner`.
- Removed the source landing form and its separate Supabase submission/storage behavior.
- Sanitized user-facing copy to avoid CIBIL wording and use credit health / financial analysis language.
- Added landing-specific components and scoped landing styles so admin/partner screens remain isolated.

Verification:

- `rg "CIBIL|Cibil|cibil|CibilCheck|cibilcheck" src` returned no matches.
- Local HTTP checks for `/` and `/home` returned 200 and confirmed `InsightIQ`, `Partner Login`, and `Start Financial Analysis` render with no CIBIL text.
- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed after build regenerated `.next/types`.

## 2026-05-10 - Developer - Demo Partner Seed Migration

Summary:

- Added Supabase migration to seed the demo partner account `user@demo.in`.
- Demo seed creates/updates auth user, user profile, partner row, wallet balance, partner commercials, and signed demo agreement.
- This makes the demo account reproducible from the repo for fresh environments.

Verification:

- Migration file added. Existing DB already has the demo account; apply migration only where demo seed is needed.

## 2026-06-25 - Developer - Harden File Process Workflow

Summary:

- Added persisted file status history, notes, follow-up date, rejection reason, and lender trail fields.
- Added CRM backend actions for adding file notes, updating follow-up dates, and saving status movements with history.
- Added File Process table follow-up visibility.
- Added File Process detail activity tab with status history, notes, and lender trail.
- Added detail-panel controls for follow-up date, quick notes, mark submitted, and reject with reason.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Open Lender Details From Button

Summary:

- Removed the always-visible lender details section below the Lender Selection table.
- Made lender details open only from the row `Select Lender` button.
- Moved lender options into a modal so the file table remains the primary screen.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Reshape Lender Selection And File Process

Summary:

- Changed Lender Selection to a table-first workflow for eligibility-checked files.
- Kept lender options below the selected file and allowed switching to another lender.
- Renamed Loan Applications navigation and page title to File Process.
- Added Case Sent status and wired status dropdown updates to the CRM backend.
- Added Change Lender action from File Process back to Lender Selection for the same lead.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Make Application Status Pills Clickable

Summary:

- Converted Loan Application Tracking status summary pills into quick filters.
- Added active visual state for selected pill filters.
- Synced the status dropdown with quick filter selections, including an In Progress filter.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Add Lender Selection Demo Leads

Summary:

- Expanded the CRM demo eligibility seed to create three fresh checked leads.
- Added home loan, personal loan, and business loan demo reports with lender matches.
- Reset demo applications during seed so the lender selection flow can be tested repeatedly.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Link Lender Selection To Application View

Summary:

- Added a `View Application` CTA after creating a loan application from Lender Selection.
- Passed the created application id into Loan Application Tracking through the URL.
- Auto-opened and filtered the created application in Loan Application Tracking.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Separate Lender Selection Workflow

Summary:

- Kept Eligibility Checker focused on running eligibility checks and saving bureau reports.
- Removed direct lender submission actions from Eligibility Checker and Eligibility Reports.
- Added a dedicated CRM Lender Selection module for eligibility-checked leads with matched lender options.
- Wired Lender Selection to create loan applications through the existing lender submission action.
- Added Lender Selection to the CRM sidebar.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-06-24 - Developer - Clarify Send To Lender Flow

Summary:

- Added clear success feedback after a checked lead is sent to a lender.
- Added a `Sent` badge for leads already submitted to lender queue.
- Made the demo lender eligibility seed reset prior demo applications so the `Send to Lender` action can be tested repeatedly.
- Prevented duplicate lender applications for the same lead and lender.

Verification:

- `npm run type-check -- --pretty false` passed.
- `NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" NEXT_PUBLIC_SUPABASE_ANON_KEY="placeholder" SUPABASE_SERVICE_ROLE_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 npm run build` passed.

## 2026-05-10 - Coordinator - Agent Operating System

Summary:

- Added `AGENTS.md` with five role definitions: Auditor, Project Manager, Developer, Coordinator, and Personal Assistant.
- Added `WORKLOG.md` so agents can track meaningful changes.
- Added task docs structure under `docs/tasks/`.

Verification:

- Documentation-only change. No build required.

## 2026-05-09 - Developer - Encrypted Environment Bundle

Summary:

- Added `.env.enc` for portable encrypted environment setup.
- Added `scripts/decrypt-env.ps1` for local `.env` creation.

Verification:

- Decrypt test passed by comparing SHA-256 hash of decrypted output with local `.env`.

## 2026-05-09 - Developer - Partner Agreement Consent Flow

Summary:

- Added partner agreement table migration.
- Added admin agreement upload/list/status APIs.
- Added partner agreement fetch/sign APIs.
- Added partner `/agreement` page.
- Updated admin agreement UI.
- Updated route protection to block partner portal access until agreement is signed.
- Fixed auth loading edge case in `AuthContext`.

Verification:

- `npm run build -- --no-lint` passed.
- `npm run type-check -- --pretty false` passed.

# 2026-10-20 Binta production release staging

- Prepared an isolated release checkout from `origin/main` with only the Binta API contract commits and production implementation; did not deploy the dirty development checkout.
- Kept the legacy non-Binta standard response normalizer identical to the release baseline. Added separate Binta production normalization, mTLS attestation, atomic live-credit migration, and console certificate/IP/key gates.
- Verified synthetic Binta contract and proxy tests, TypeScript type-check, and optimized Next.js build. No live bureau call, production key, credits, database migration, or app deployment occurred.
- Release remains blocked by Supabase migration-history divergence, blocked rollback-check command, Vercel project authorization, unconfigured app-side proxy secret, and positive Binta client-certificate testing. See `docs/tasks/binta-production-readiness.md`.

# 2026-10-20 Binta database and Vercel access

- Verified the exact Bureau Portal Supabase project and Vercel project/team. Applied only the Binta atomic migration after a transaction-rollback dry execution; verified the new tables, reservation RPC and migration-history entry.
- Backfilled nine zero-credit live wallets. No production key, credits, live bureau call or production traffic switch was issued. Unrelated Supabase migration-history divergence remains and was not modified.
- Vercel CLI access is restored. The release still requires a clean-main production-off deploy, app/proxy secret pairing, positive Binta mTLS test and response-archive/concurrency verification before go-live.

# 2026-10-20 Bridge admin loading fix

- Decoupled the Bridge session check from the admin data fetch so a slow backend cannot leave the page on the initial session spinner indefinitely. Both requests now have bounded timeouts and surface a visible error.
- Removed the API Hub admin GET's unconditional store write. Repeated reads were updating the store timestamp and could overwrite concurrent onboarding edits with stale normalized data.
- Kept Binta production disabled; no production key, credit allocation, or live bureau request is part of this fix.
- Live browser verification exposed a second issue: the global partner AdminProvider received a 401 on the Bridge host, and shared authFetch signed out and reloaded `/admin` repeatedly. Hub-host 401/403 responses now return to their caller without triggering the unrelated Supabase logout redirect; non-hub behavior is unchanged.

# 2026-10-20 Binta production environment staging

- Set the approved Binta production certificate SHA-256 in the exact Bureau Portal Vercel Production environment and explicitly set the global production switch to false. Deployed unchanged `main` as `dpl_GVLQFqHyJbtxgSSMAGWCWztvDxNB` (READY).
- Confirmed Binta's production IP and UAT sign-off in the authenticated Bridge console. Allocated exactly five live credits at the owner's request; the refreshed console showed `Live 5` and UAT balance four.
- No production key, live bureau call, positive client-certificate test, or go-live approval occurred. See `docs/tasks/binta-production-readiness.md` for open gates.

## 2026-12-16 Score state dropdown
- Replaced the Score credit-profile State text field with a required dropdown using the existing 36-state/UT directory. Submitted values remain state names.
- Reused desktop and mobile field sizing/focus styles for the select; no unrelated screens changed.

## Production deployment result - 2026-12-16
- Source commit a2593950936e28b411a15b9100ecdb33be8638dd, deployed from clean main equal to origin/main.
- Vercel deployment dpl_38iTsb8KeR5XUnaLRs5JJoSMMnQf READY. https://score.credittrust.in returns 200 with the new Score journey.
- Public price returns INR 99. New-session status returns new. Protected download/admin pricing return 401. Production dashboard-preview returns 404. Legal page, admin pricing page, partner login and Hub returned 200 (reachability checks, not complete regression tests).
- Live OTP request through the customer UI was accepted and the page advanced to OTP entry. User receipt/verification not yet confirmed for this request.
- Invalid OTP inputs return 400; cross-origin send 403; unsigned webhook and unauthenticated order/generate requests 401.
- No real payment or live bureau request was performed. Cashfree checkout/allowlisting, webhook delivery, paid report generation and actual PDF download still need owner acceptance testing.

## 2026-12-16 Score post-payment and report layout fixes
- Measure rendered credit-account rows and create continuation pages before the reserved note/footer. Keep full wrapped lender names, all rows, history links, and updated page numbers.
- Cashfree return shows payment verification then confirmed-payment/report preparation, with an explicit Go to Dashboard action; pending generation polls only the owned request.
- Add same-origin POST logout clearing Score viewer and mobile-verification cookies, with desktop/mobile dashboard action. Fresh tabs require OTP again; saved reports remain available after verification.
- Tests: 13 route checks and security checks passed with no external requests. Synthetic 0/41/90-account PDF render tests preserve every row without note/footer overlap, including long lender names.
- Final build and type-check passed. Removed the extra dashboard score-band caption as requested; logout endpoint and no-auto-redirect checks passed.
- 2026-12-16: Score-only favicon uses the exact existing purple/gold CreditTrust logo mark in a square SVG viewport; unrelated portal icons unchanged. Type-check passed.
- 2026-12-17: Paginate repayment-history cards using rendered height, preserve all buckets and account anchors, split oversized histories with continuation headings. Synthetic 0/41/90 accounts with 36 history buckets each passed overflow and preservation checks; rendered output inspected.
- 2026-12-17: Admin-only CIBIL V1 DTC now requests request_crv1_pdf per provider instruction. Handle validated direct PDF and JSON PDF URL/base64; preserve JSON output. Score provider and PDF unchanged. Type-check passed; no live bureau call made.

## 2026-12-18 Binta source account-status passthrough

- Return the source accountStatus unchanged, or null when absent/null. Do not synthesize Not disclosed or infer Closed from dateClosed.
- Preserve date_closed independently. Summary, delinquency, score and other mappings are unchanged.
- Regression suite covers absent, null, empty, whitespace-bearing, explicit and numeric statuses with a closure date; Binta contract/redaction/mTLS tests pass.
- No live bureau pull or historical response rewrite performed.

## Binta delinquency indicator source-only correction (local, not deployed)

- Removed derived account-level delinquency boolean based on latest DPD or overdue amount. No verified upstream account-level indicator is currently mapped, so retain the response key with null rather than infer true/false or guess a source field name.
- Preserve source-summary delinquentAccounts mapping and individual overdue amounts/payment-history tokens. Summary count is not copied to account-level status.
- Regression cases cover positive DPD/overdue, zero values, unavailable values and supplied summary counts. Binta regression suite and targeted TypeScript check passed. No live bureau request; no production release in this step.

- Release approved by owner: deploy this scoped correction from main. Other normalization rules remain unchanged; client clarification will describe the current source-only delinquency behavior.

- Owner approved production release of the scoped pagination fix. Regression rerun passed for 0, 1, 2 (oversized history), 42 and 100 accounts; source buckets and account IDs preserved, no overflow or avoidable gaps. Release from synchronized main only.

## 2026-12-18 - Admin DTC PDF and Customer Master history
- Corrected success detection for the observed request_crv1_pdf response envelope.
- Added admin-only persisted request history, private PDF archive and authenticated downloads, with pre-call audit insertion and unknown timeout handling.
- Added Customer Master DTC tab with search/date filters, pagination, JSON/details and PDF downloads; existing bureau/Binta/customer report paths untouched.
- Verified build, then type-check, plus synthetic provider/archive/auth/error tests. Database migration and RLS verified; no extra billable live pull used for tests.
