create table if not exists public.score_service_settings (
  id integer primary key default 1 check (id = 1),
  report_price_inr numeric(10, 2) not null check (report_price_inr >= 1 and report_price_inr <= 10000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

insert into public.score_service_settings (id, report_price_inr)
values (1, 99)
on conflict (id) do nothing;

alter table public.score_service_settings enable row level security;
revoke all on public.score_service_settings from anon, authenticated;
