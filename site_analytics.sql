-- Run once in the existing Supabase SQL editor. No public table access.
begin;
create table if not exists public.site_analytics_events (
 event_id uuid primary key,
 session_id uuid not null,
 event_type text not null check (event_type in ('visit','page_view','copy_ip','easter_started','crystal_found','easter_completed')),
 section_id text,
 crystal_id smallint check (crystal_id between 1 and 3),
 created_at timestamptz not null default now()
);
alter table public.site_analytics_events enable row level security;
revoke all on public.site_analytics_events from anon, authenticated;
create index if not exists site_analytics_date on public.site_analytics_events(created_at);
create index if not exists site_analytics_session on public.site_analytics_events(session_id,created_at);
create unique index if not exists site_analytics_visit_once on public.site_analytics_events(session_id) where event_type = 'visit';
create unique index if not exists site_analytics_completion_once on public.site_analytics_events(session_id) where event_type = 'easter_completed';

create or replace function public.record_site_event(p_event_id uuid, p_session_id uuid, p_event_type text, p_section_id text, p_crystal_id smallint)
returns void language plpgsql security definer set search_path = public as $$
begin
 -- Serialize requests for a session and cap bursts. No IP addresses are stored.
 perform pg_advisory_xact_lock(hashtextextended(p_session_id::text,0));
 if (select count(*) from public.site_analytics_events where session_id=p_session_id and created_at > now()-interval '1 minute') >= 60 then return; end if;
 insert into public.site_analytics_events(event_id,session_id,event_type,section_id,crystal_id)
 values(p_event_id,p_session_id,p_event_type,p_section_id,p_crystal_id) on conflict do nothing;
end;
$$;
revoke all on function public.record_site_event(uuid,uuid,text,text,smallint) from public, anon, authenticated;
grant execute on function public.record_site_event(uuid,uuid,text,text,smallint) to service_role;

create or replace function public.site_analytics_summary(p_days integer default 30)
returns jsonb language sql stable security definer set search_path = public as $$
 with events as (
  select * from public.site_analytics_events
  where created_at >= ((now() at time zone 'America/Fortaleza')::date - (case when p_days=7 then 6 else 29 end))::timestamp at time zone 'America/Fortaleza'
 ), daily as (
  select (created_at at time zone 'America/Fortaleza')::date as day, count(*) filter(where event_type='visit') as visits
  from events group by 1
 ), pages as (
  select section_id, count(*) as views from events where event_type='page_view' and section_id is not null group by 1
 )
 select jsonb_build_object(
  'visits', count(*) filter(where event_type='visit'),
  'page_views', count(*) filter(where event_type='page_view'),
  'copy_ip', count(*) filter(where event_type='copy_ip'),
  'easter_started', count(*) filter(where event_type='easter_started'),
  'crystals', count(*) filter(where event_type='crystal_found'),
  'easter_completed', count(*) filter(where event_type='easter_completed'),
  'daily', coalesce((select jsonb_agg(to_jsonb(daily) order by day) from daily),'[]'::jsonb),
  'pages', coalesce((select jsonb_agg(to_jsonb(pages) order by views desc) from pages),'[]'::jsonb)
 ) from events;
$$;
revoke all on function public.site_analytics_summary(integer) from public, anon, authenticated;
grant execute on function public.site_analytics_summary(integer) to service_role;
commit;
