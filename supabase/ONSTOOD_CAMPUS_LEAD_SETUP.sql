-- ONSTOOD Campus Lead + referral system
-- Run once in Supabase SQL Editor.
-- It is additive: it creates new tables/functions and does not modify existing feature tables.

create extension if not exists pgcrypto;

create table if not exists public.onstood_referral_codes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.onstood_referrals (
  referred_user_id uuid primary key references public.profiles(id) on delete cascade,
  referrer_user_id uuid not null references public.profiles(id) on delete cascade,
  referral_code text not null,
  created_at timestamptz not null default now(),
  constraint onstood_no_self_referral check (referred_user_id <> referrer_user_id)
);

create index if not exists onstood_referrals_referrer_idx
  on public.onstood_referrals(referrer_user_id, created_at);

alter table public.onstood_referral_codes enable row level security;
alter table public.onstood_referrals enable row level security;

-- No direct client table access is required; the app uses SECURITY DEFINER RPCs below.

create or replace function public.onstood_make_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  loop
    v_code := upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10));
    exit when not exists (
      select 1 from public.onstood_referral_codes where code = v_code
    );
  end loop;
  return v_code;
end;
$$;

create or replace function public.onstood_get_or_create_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_code text;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  select code into v_code
  from public.onstood_referral_codes
  where user_id = v_user;

  if v_code is null then
    loop
      v_code := public.onstood_make_referral_code();
      begin
        insert into public.onstood_referral_codes(user_id, code)
        values (v_user, v_code);
        exit;
      exception when unique_violation then
        select code into v_code
        from public.onstood_referral_codes
        where user_id = v_user;
        if v_code is not null then exit; end if;
      end;
    end loop;
  end if;

  return v_code;
end;
$$;

create or replace function public.onstood_claim_referral(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_referrer uuid;
  v_created_at timestamptz;
begin
  if v_user is null or nullif(trim(p_code), '') is null then
    return false;
  end if;

  -- A referral can only be claimed by a genuinely new account.
  select created_at into v_created_at from auth.users where id = v_user;
  if v_created_at is null or v_created_at < now() - interval '7 days' then
    return false;
  end if;

  select user_id into v_referrer
  from public.onstood_referral_codes
  where code = upper(trim(p_code));

  if v_referrer is null or v_referrer = v_user then
    return false;
  end if;

  if not exists (select 1 from public.profiles where id = v_user) then
    return false;
  end if;

  insert into public.onstood_referrals(referred_user_id, referrer_user_id, referral_code)
  values (v_user, v_referrer, upper(trim(p_code)))
  on conflict (referred_user_id) do nothing;

  return exists (
    select 1 from public.onstood_referrals
    where referred_user_id = v_user and referrer_user_id = v_referrer
  );
end;
$$;

create or replace function public.onstood_campus_lead_status(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with target as (
  select id, trim(coalesce(university,'')) as university
  from public.profiles
  where id = p_user_id and coalesce(account_type,'student') = 'student'
), ranked as (
  select
    p.id as user_id,
    count(r.referred_user_id)::int as referrals,
    row_number() over (
      order by count(r.referred_user_id) desc,
               min(r.created_at) nulls last,
               p.id
    )::int as rank
  from public.profiles p
  join target t on lower(trim(coalesce(p.university,''))) = lower(t.university)
  left join public.onstood_referrals r on r.referrer_user_id = p.id
  where t.university <> '' and coalesce(p.account_type,'student') = 'student'
  group by p.id
), me as (
  select * from ranked where user_id = p_user_id
)
select jsonb_build_object(
  'university', coalesce((select university from target),''),
  'referrals', coalesce((select referrals from me),0),
  'rank', (select rank from me),
  'is_lead', coalesce((select rank = 1 and referrals > 0 from me),false)
);
$$;

create or replace function public.onstood_referral_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_code text;
  v_university text;
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  v_code := public.onstood_get_or_create_referral_code();

  select trim(coalesce(university,'')) into v_university
  from public.profiles
  where id = v_user and coalesce(account_type,'student') = 'student';

  with ranked as (
    select
      p.id as user_id,
      p.name,
      p.surname,
      count(r.referred_user_id)::int as referrals,
      row_number() over (
        order by count(r.referred_user_id) desc,
                 min(r.created_at) nulls last,
                 p.id
      )::int as rank
    from public.profiles p
    left join public.onstood_referrals r on r.referrer_user_id = p.id
    where v_university <> ''
      and coalesce(p.account_type,'student') = 'student'
      and lower(trim(coalesce(p.university,''))) = lower(v_university)
    group by p.id, p.name, p.surname
  ), top10 as (
    select jsonb_agg(
      jsonb_build_object(
        'user_id', user_id,
        'name', coalesce(name,''),
        'surname', coalesce(surname,''),
        'referrals', referrals,
        'rank', rank,
        'is_lead', rank = 1 and referrals > 0
      ) order by rank
    ) as rows
    from ranked
    where rank <= 10
  ), me as (
    select * from ranked where user_id = v_user
  )
  select jsonb_build_object(
    'referral_code', v_code,
    'university', coalesce(v_university,''),
    'eligible', coalesce(v_university,'') <> '',
    'referrals', coalesce((select referrals from me),0),
    'rank', (select rank from me),
    'is_lead', coalesce((select rank = 1 and referrals > 0 from me),false),
    'top10', coalesce((select rows from top10),'[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.onstood_get_or_create_referral_code() to authenticated;
grant execute on function public.onstood_claim_referral(text) to authenticated;
grant execute on function public.onstood_campus_lead_status(uuid) to authenticated;
grant execute on function public.onstood_referral_dashboard() to authenticated;
