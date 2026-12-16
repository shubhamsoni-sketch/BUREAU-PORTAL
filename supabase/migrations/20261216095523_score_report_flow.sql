create table if not exists public.score_report_requests (
  id uuid primary key default gen_random_uuid(),
  viewer_id uuid not null,
  full_name text not null,
  mobile text not null,
  pan text not null,
  dob date not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null,
  consent_at timestamptz not null,
  consent_ip text,
  consent_user_agent text,
  mobile_verified_at timestamptz,
  status text not null default 'awaiting_verification',
  report_id text,
  report_json jsonb,
  normalized_json jsonb,
  api_error text,
  generation_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists score_report_viewer_idx on public.score_report_requests(viewer_id, created_at desc);
create index if not exists score_report_mobile_idx on public.score_report_requests(mobile, created_at desc);

create table if not exists public.score_payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.score_report_requests(id),
  order_id text not null unique,
  amount_inr numeric(10, 2) not null check (amount_inr >= 1),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'created',
  gateway_order_json jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists score_payment_request_idx on public.score_payments(request_id, created_at desc);
alter table public.score_report_requests enable row level security;
alter table public.score_payments enable row level security;
revoke all on public.score_report_requests from anon, authenticated;
revoke all on public.score_payments from anon, authenticated;
