-- Site statistics. Everything lives in `stats`, which the public API cannot
-- reach. Visitors can only read the Cheetah download totals, through
-- public.cheetah_downloads().
create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema stats;
revoke all on schema stats from public, anon, authenticated;

-- One row per page view or click. No IP address, cookie or user agent is kept:
-- `visitor` is a hash with a secret that is replaced and deleted every day, so
-- a person cannot be followed from one day to the next.
create table stats.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  kind text not null check (kind in ('view', 'apk_download', 'cv_download')),
  path text not null check (length(path) <= 200),
  visitor text not null,
  referrer text check (length(referrer) <= 120),
  campaign text check (length(campaign) <= 80),
  country text check (length(country) = 2),
  device text not null,
  browser text not null,
  os text not null
);
create index events_day_visitor on stats.events (day, visitor);
alter table stats.events enable row level security;

create table stats.daily_secret (
  day date primary key,
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
alter table stats.daily_secret enable row level security;

create table stats.downloads (at timestamptz primary key default now(), total integer not null check (total >= 0));
alter table stats.downloads enable row level security;

create table stats.releases (version text primary key, released date not null, downloads integer not null check (downloads >= 0));
alter table stats.releases enable row level security;

create function public.record_event(
  p_ip text, p_agent text, p_kind text, p_path text, p_referrer text,
  p_campaign text, p_country text, p_device text, p_browser text, p_os text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  who text;
begin
  insert into stats.daily_secret (day) values (today) on conflict do nothing;
  delete from stats.daily_secret where day < today;
  select left(encode(extensions.digest(s.secret || p_ip || p_agent, 'sha256'), 'hex'), 24)
    into who from stats.daily_secret s where s.day = today;
  -- Limits so that nobody can fill the free database.
  if (select count(*) from stats.events e where e.day = today and e.visitor = who) >= 200
    or (select count(*) from stats.events e where e.day = today) >= 20000 then
    return;
  end if;
  insert into stats.events (day, kind, path, visitor, referrer, campaign, country, device, browser, os)
  values (today, p_kind, p_path, who, p_referrer, p_campaign, p_country, p_device, p_browser, p_os);
end $$;

create function public.downloads_due() returns boolean
language sql security definer set search_path = '' as $$
  select not exists (select 1 from stats.downloads where at > now() - interval '10 minutes');
$$;

create function public.record_downloads(p_releases jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare sum_total integer;
begin
  insert into stats.releases (version, released, downloads)
  select r->>'version', (r->>'released')::date, (r->>'downloads')::integer from jsonb_array_elements(p_releases) r
  on conflict (version) do update set released = excluded.released, downloads = greatest(stats.releases.downloads, excluded.downloads);
  -- A release removed from GitHub keeps its last count, so the total never drops.
  select sum(downloads) into sum_total from stats.releases;
  insert into stats.downloads (total) values (sum_total);
  return sum_total;
end $$;

-- The only thing the website reads: the last total of every past day, and every
-- hourly total of the last two days so that the line moves during the day.
create function public.cheetah_downloads() returns jsonb
language sql stable security definer set search_path = '' as $$
  with readings as (
    select at, total, row_number() over (partition by (at at time zone 'Asia/Kolkata')::date order by at desc) as n from stats.downloads
  )
  select jsonb_build_object(
    'points', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'total', total) order by at) from readings where n = 1 or at > now() - interval '48 hours'), '[]'),
    'releases', coalesce((select jsonb_agg(jsonb_build_object('version', version, 'date', released, 'downloads', downloads) order by released, version) from stats.releases), '[]')
  );
$$;

revoke all on function public.record_event, public.downloads_due, public.record_downloads, public.cheetah_downloads from public, anon, authenticated;
grant execute on function public.record_event, public.downloads_due, public.record_downloads to service_role;
grant execute on function public.cheetah_downloads to anon, authenticated, service_role;

-- Ready-made answers for the owner: Table Editor > schema `stats`.
-- Visitors are counted per day, so someone who returns tomorrow counts again.
create view stats.by_day with (security_invoker = true) as
  select day, count(distinct visitor) filter (where kind = 'view') as visitors,
    count(*) filter (where kind = 'view') as page_views,
    count(*) filter (where kind = 'apk_download') as apk_clicks,
    count(*) filter (where kind = 'cv_download') as cv_downloads
  from stats.events group by day order by day desc;
create view stats.top_pages with (security_invoker = true) as
  select path, count(distinct (day, visitor)) as visitors, count(*) as page_views from stats.events where kind = 'view' group by path order by visitors desc;
create view stats.top_sources with (security_invoker = true) as
  select coalesce(campaign, referrer, 'Direct or unknown') as source, count(distinct (day, visitor)) as visitors from stats.events e
  where kind = 'view' and id = (select min(f.id) from stats.events f where f.day = e.day and f.visitor = e.visitor) group by 1 order by visitors desc;
create view stats.countries with (security_invoker = true) as
  select coalesce(country, '??') as country, count(distinct (day, visitor)) as visitors from stats.events where kind = 'view' group by 1 order by visitors desc;
create view stats.devices with (security_invoker = true) as
  select device, os, browser, count(distinct (day, visitor)) as visitors from stats.events where kind = 'view' group by 1, 2, 3 order by visitors desc;

-- 25 past every hour UTC is 5 to the hour in India, so the last reading is at 23:55.
select cron.schedule('record-downloads', '25 * * * *', $$
  select net.http_post(url := 'https://myydaujriwyapmljbcmy.supabase.co/functions/v1/record-downloads', timeout_milliseconds := 15000);
$$);
