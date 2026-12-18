-- Admin-only history. Browser roles cannot access report JSON or storage directly.
create table public.admin_dtc_report_requests (
  id uuid primary key,
  requested_by uuid not null references auth.users(id),
  customer_name text not null,
  pan text not null,
  mobile text not null,
  request_payload jsonb not null,
  consent_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','success','failed','unknown')),
  transaction_id text,
  http_status integer,
  business_status text,
  raw_response jsonb,
  pdf_url text,
  pdf_path text,
  error text,
  pdf_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index admin_dtc_history_created_idx on public.admin_dtc_report_requests (created_at desc);
alter table public.admin_dtc_report_requests enable row level security;
revoke all on public.admin_dtc_report_requests from anon, authenticated;
grant all on public.admin_dtc_report_requests to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('admin-dtc-reports', 'admin-dtc-reports', false, 15728640, array['application/pdf'])
on conflict (id) do nothing;
