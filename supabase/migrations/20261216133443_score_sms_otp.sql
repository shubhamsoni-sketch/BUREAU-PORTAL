-- Score-only OTP state. No plaintext OTPs; all access is service-role only.
create table public.score_otp_challenges (
 id uuid primary key, viewer_id uuid not null, mobile text not null,
 ip_hash text not null, otp_hash text not null,
 state text not null default 'sending', attempts integer not null default 0,
 transaction_id text, expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index score_otp_mobile_time on public.score_otp_challenges(mobile,created_at desc);
create index score_otp_ip_time on public.score_otp_challenges(ip_hash,created_at desc);
create table public.score_mobile_identities (
 mobile text primary key, viewer_id uuid not null unique default gen_random_uuid(),
 verified_at timestamptz not null default now()
);
alter table public.score_otp_challenges enable row level security;
alter table public.score_mobile_identities enable row level security;
revoke all on public.score_otp_challenges, public.score_mobile_identities from anon, authenticated;
grant select,insert,update,delete on public.score_otp_challenges, public.score_mobile_identities to service_role;

create function public.score_reserve_otp(p_id uuid,p_viewer uuid,p_mobile text,p_ip text,p_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare recent timestamptz;
begin
 -- Serialize rate limits across server instances, including simultaneous resends.
 perform pg_advisory_xact_lock(hashtextextended('score-ip:'||p_ip,0));
 perform pg_advisory_xact_lock(hashtextextended('score-mobile:'||p_mobile,0));
 select max(created_at) into recent from score_otp_challenges where mobile=p_mobile;
 if recent > now()-interval '60 seconds' then
   return jsonb_build_object('ok',false,'retry_after',60);
 end if;
 if (select count(*) from score_otp_challenges where mobile=p_mobile and created_at>now()-interval '1 hour') >= 5
 or (select count(*) from score_otp_challenges where ip_hash=p_ip and created_at>now()-interval '1 hour') >= 20 then
   return jsonb_build_object('ok',false,'retry_after',3600);
 end if;
 update score_otp_challenges set state='superseded' where mobile=p_mobile and state in ('sending','sent');
 insert into score_otp_challenges(id,viewer_id,mobile,ip_hash,otp_hash,expires_at)
 values(p_id,p_viewer,p_mobile,p_ip,p_hash,now()+interval '5 minutes');
 return jsonb_build_object('ok',true);
end $$;

create function public.score_verify_otp(p_id uuid,p_viewer uuid,p_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c score_otp_challenges%rowtype; v uuid;
begin
 select * into c from score_otp_challenges where id=p_id and viewer_id=p_viewer for update;
 if not found then return jsonb_build_object('ok',false); end if;
 if c.state <> 'sent' or c.expires_at<=now() or c.attempts>=5 then return jsonb_build_object('ok',false); end if;
 update score_otp_challenges set attempts=attempts+1 where id=p_id;
 if c.otp_hash<>p_hash then return jsonb_build_object('ok',false); end if;
 update score_otp_challenges set state='verified' where id=p_id;
 insert into score_mobile_identities(mobile) values(c.mobile)
 on conflict(mobile) do update set verified_at=now()
 returning viewer_id into v;
 return jsonb_build_object('ok',true,'viewer_id',v,'mobile',c.mobile);
end $$;
revoke all on function public.score_reserve_otp(uuid,uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.score_verify_otp(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.score_reserve_otp(uuid,uuid,text,text,text) to service_role;
grant execute on function public.score_verify_otp(uuid,uuid,text) to service_role;
