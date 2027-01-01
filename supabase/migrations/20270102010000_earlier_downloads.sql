-- Totals the owner noted before the hourly readings began (India time).
alter table stats.downloads add column approximate boolean not null default false;
insert into stats.downloads (at, total, approximate) values
  ('2026-12-31 17:00+05:30', 71, true),
  ('2026-12-31 23:12+05:30', 454, true),
  ('2027-01-01 23:12+05:30', 773, false),
  ('2027-01-02 01:12+05:30', 782, false);

create or replace function public.cheetah_downloads() returns jsonb
language sql stable security definer set search_path = '' as $$
  with readings as (
    select at, total, approximate, row_number() over (partition by (at at time zone 'Asia/Kolkata')::date order by at desc) as n from stats.downloads
  )
  select jsonb_build_object(
    'points', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'total', total, 'approximate', approximate) order by at) from readings where n = 1 or approximate or at > now() - interval '48 hours'), '[]'),
    'releases', coalesce((select jsonb_agg(jsonb_build_object('version', version, 'date', released, 'downloads', downloads) order by released, version) from stats.releases), '[]')
  );
$$;
