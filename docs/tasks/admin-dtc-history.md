# Admin CIBIL V1 DTC history

## Scope
Only manual admin DTC requests. Binta, partner pull and Score customer report paths are unchanged.

## Behaviour
- Require admin authentication and explicit recorded-consent confirmation.
- Save a pending request before the provider call; refuse the call if history insertion fails.
- Request request_crv1_pdf and parse the observed data.report_response + pdf_response envelope, retaining the original JSON.
- Persist success/failure/unknown outcomes with customer identity, consent timestamp, actor, transaction ID and timestamps.
- Archive returned PDFs in a private bucket. Permit only the observed HTTPS report.verifyal.com storage URL; no redirects. Validate PDF magic and 15 MiB maximum.
- Customer Master -> CIBIL V1 DTC provides paginated search, IST date filters, details and authenticated JSON/PDF downloads.
- Existing provider URL is a fallback when archiving fails. No download triggers a new paid pull.
- Transport timeout/non-JSON response is unknown; pending can also mean interrupted processing. No automatic repeat calls.
- A repeated request ID is rejected. This does not deduplicate separate intentional pulls of the same PAN.

## Verification
- npm run build -- --no-lint: passed.
- npm run type-check -- --pretty false: passed.
- node scripts/test-admin-dtc-history.cjs: passed, synthetic mocked provider and storage; no chargeable verification pull.
- Migration applied to bureau portal qoseffoyxasnqqdrcesb. RLS enabled; anon/authenticated SELECT denied; service-role INSERT allowed.

## Limitations
- Old manual pulls made before this feature are not automatically backfilled.
- PDF availability depends on provider generation. Direct-PDF responses contain no JSON.
- If a provider response is received but its history update fails, the UI warns to download it immediately; the pending audit row remains.
- A real authorized pull after release is needed to verify the provider-to-storage path end-to-end. Synthetic tests do not establish provider availability.
