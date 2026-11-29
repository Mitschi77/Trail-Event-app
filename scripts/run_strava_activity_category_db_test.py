#!/usr/bin/env python3
"""Apply and verify the Strava activity-category migration on ephemeral PostgreSQL."""

import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "supabase/migrations/20261129100000_strava_activity_category.sql"


def psql(*, sql=None, file=None):
    command = ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-qAt"]
    command += ["-f", str(file)] if file else ["-c", sql]
    result = subprocess.run(
        command, check=True, text=True, capture_output=True, env=os.environ.copy()
    )
    return result.stdout.strip()


def main():
    setup = """
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create or replace function auth.uid() returns uuid
      language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;

    create table public.strava_activities (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      provider text not null default 'strava' check (provider = 'strava'),
      provider_activity_id text not null,
      name text not null,
      sport_type text not null,
      started_at timestamptz,
      distance_m numeric,
      moving_time_seconds integer,
      elapsed_time_seconds integer,
      total_elevation_gain_m numeric,
      updated_at timestamptz not null default now(),
      created_at timestamptz not null default now(),
      unique (user_id, provider_activity_id)
    );
    alter table public.strava_activities enable row level security;
    revoke all on table public.strava_activities from anon, authenticated;
    grant select on table public.strava_activities to authenticated;
    grant all on table public.strava_activities to service_role;
    create policy "Users can read their own Strava activities"
      on public.strava_activities for select to authenticated
      using ((select auth.uid()) = user_id);

    insert into auth.users(id) values
      ('00000000-0000-0000-0000-000000000001'),
      ('00000000-0000-0000-0000-000000000002');
    insert into public.strava_activities(user_id, provider_activity_id, name, sport_type)
    values
      ('00000000-0000-0000-0000-000000000001', 'activity-a', 'Morning trail', 'TrailRun'),
      ('00000000-0000-0000-0000-000000000002', 'activity-b', 'Evening run', 'Run');
    """
    psql(sql=setup)
    psql(file=MIGRATION)

    tests = """
    do $$
    begin
      if (select count(*) from public.strava_activities where activity_category <> 'training') <> 0 then
        raise exception 'Existing activities must default to training';
      end if;
      if not has_column_privilege('authenticated', 'public.strava_activities', 'activity_category', 'UPDATE') then
        raise exception 'Authenticated users need category update permission';
      end if;
      if has_column_privilege('authenticated', 'public.strava_activities', 'name', 'UPDATE') then
        raise exception 'Authenticated users must not be able to rewrite imported activity names';
      end if;
      begin
        update public.strava_activities set activity_category = 'other';
        raise exception 'Expected invalid category rejection';
      exception when check_violation then null;
      end;
    end $$;

    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
    update public.strava_activities
       set activity_category = 'race'
     where provider_activity_id = 'activity-a';
    update public.strava_activities
       set activity_category = 'race'
     where provider_activity_id = 'activity-b';
    reset role;

    do $$
    begin
      if (select activity_category from public.strava_activities where provider_activity_id = 'activity-a') <> 'race' then
        raise exception 'Owner must be able to classify their own activity';
      end if;
      if (select activity_category from public.strava_activities where provider_activity_id = 'activity-b') <> 'training' then
        raise exception 'RLS must prevent changing another user activity';
      end if;
      if (select count(*) from public.strava_activities) <> 2 then
        raise exception 'Migration must preserve all imported activity rows';
      end if;
    end $$;
    select 'passed';
    """
    result = psql(sql=tests)
    if result.splitlines()[-1] != "passed":
        raise AssertionError(f"Unexpected PostgreSQL test result: {result}")
    print(
        "Strava activity-category PostgreSQL test passed: existing rows default to training, "
        "race/training categories are constrained, users can update only their own category, "
        "and imported activity fields remain read-only."
    )


if __name__ == "__main__":
    main()
