#!/usr/bin/env python3
"""Apply NORTHBOUND approval migration to ephemeral PostgreSQL and verify fail-closed RLS."""

import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "supabase/migrations/20261201100000_northbound_manual_account_approval.sql"
HARDENING_MIGRATION = ROOT / "supabase/migrations/20261202110000_northbound_private_access_functions.sql"
OWNER = "a5d10e85-e559-4d44-9ee0-d8b8de08262f"
OTHER = "b5d10e85-e559-4d44-9ee0-d8b8de08262f"
NEW_USER = "c5d10e85-e559-4d44-9ee0-d8b8de08262f"


def psql(*, sql=None, file=None):
    command = ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-qAt"]
    command += ["-f", str(file)] if file else ["-c", sql]
    result = subprocess.run(command, check=True, text=True, capture_output=True, env=os.environ.copy())
    return result.stdout.strip()


def main():
    tables = [
        "community_profiles", "community_reports", "community_trail_assets",
        "community_trail_comments", "community_trail_favorites", "community_trail_reviews",
        "community_trails", "event_change_proposals", "event_push_subscriptions",
        "event_push_rate_limits", "planner_data", "strava_connections",
        "strava_oauth_states", "strava_activities", "strava_race_activity_links",
    ]
    setup = """
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      raw_app_meta_data jsonb not null default '{}'::jsonb,
      email_confirmed_at timestamptz
    );
    create or replace function auth.uid() returns uuid
      language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    grant usage on schema public to authenticated;

    create schema storage;
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text not null,
      name text not null
    );
    alter table storage.objects enable row level security;
    create policy existing_storage_access on storage.objects
      as permissive for all to authenticated
      using (split_part(name, '/', 1) = auth.uid()::text)
      with check (split_part(name, '/', 1) = auth.uid()::text);
    grant usage on schema storage to authenticated;
    grant select, insert, update, delete on storage.objects to authenticated;

    create table public.planner_data (
      user_id uuid primary key,
      data jsonb not null default '{}'::jsonb
    );
    alter table public.planner_data enable row level security;
    create policy planner_owner_access on public.planner_data
      as permissive for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid());
    grant select, insert, update, delete on public.planner_data to authenticated;
    """
    for table in tables:
        if table == "planner_data":
            continue
        setup += f"""
        create table public.{table} (id uuid primary key default gen_random_uuid());
        alter table public.{table} enable row level security;
        create policy existing_{table}_access on public.{table}
          as permissive for all to authenticated using (true) with check (true);
        grant select, insert, update, delete on public.{table} to authenticated;
        """
    setup += f"""
    insert into auth.users(id, raw_app_meta_data, email_confirmed_at) values
      ('{OWNER}', '{{}}'::jsonb, now()),
      ('{OTHER}', '{{}}'::jsonb, now());
    insert into public.planner_data(user_id, data) values
      ('{OWNER}', '{{"private":"owner"}}'::jsonb),
      ('{OTHER}', '{{"private":"other"}}'::jsonb);
    insert into storage.objects(bucket_id, name) values
      ('trail-private-documents', '{OWNER}/receipt.pdf'),
      ('trail-private-documents', '{OTHER}/receipt.pdf');
    """
    psql(sql=setup)
    psql(file=MIGRATION)
    psql(file=HARDENING_MIGRATION)

    policy_count = psql(sql="""
      select count(*) from pg_policies
      where schemaname='public' and policyname='northbound_approved_access_required';
    """)
    if policy_count != str(len(tables)):
        raise AssertionError(f"Expected {len(tables)} restrictive table policies, found {policy_count}")

    permission_check = psql(sql="""
      select
        has_schema_privilege('anon', 'northbound_private', 'USAGE')::text || '|' ||
        has_function_privilege('anon', 'northbound_private.is_approved()', 'EXECUTE')::text || '|' ||
        has_function_privilege('authenticated', 'northbound_private.is_approved()', 'EXECUTE')::text || '|' ||
        (to_regprocedure('public.northbound_is_approved()') is null)::text || '|' ||
        (to_regprocedure('public.northbound_mark_new_user_pending()') is null)::text;
    """)
    if permission_check != "false|false|true|true|true":
        raise AssertionError(f"Approval helpers are still exposed through public/anon RPC: {permission_check}")

    owner_test = f"""
    set role authenticated;
    select set_config('request.jwt.claim.sub', '{OWNER}', false);
    do $$
    begin
      if not northbound_private.is_approved() then
        raise exception 'Existing operator was not approved';
      end if;
      if (select count(*) from public.planner_data) <> 1 then
        raise exception 'Operator cannot read exactly their own planner row';
      end if;
      if (select count(*) from storage.objects) <> 1 then
        raise exception 'Operator cannot read exactly their own private files';
      end if;
    end $$;
    reset role;
    """
    psql(sql=owner_test)

    pending_test = f"""
    set role authenticated;
    select set_config('request.jwt.claim.sub', '{OTHER}', false);
    do $$
    begin
      if not northbound_private.is_approved() then
        raise exception 'Existing non-operator account was incorrectly approved';
      end if;
      if (select count(*) from public.planner_data) <> 0 then
        raise exception 'Pending account can read personal planner data';
      end if;
      if (select count(*) from storage.objects) <> 0 then
        raise exception 'Pending account can read private Storage objects';
      end if;
      begin
        insert into public.planner_data(user_id, data)
        values ('{OTHER}', '{{"unexpected":"write"}}'::jsonb);
        raise exception 'Pending account unexpectedly wrote planner data';
      exception when insufficient_privilege then null;
      end;
      begin
        insert into storage.objects(bucket_id, name)
        values ('trail-private-documents', '{OTHER}/blocked.pdf');
        raise exception 'Pending account unexpectedly wrote a private file';
      exception when insufficient_privilege then null;
      end;
    end $$;
    reset role;
    """
    psql(sql=pending_test)

    trigger_test = f"""
    insert into auth.users(id, email_confirmed_at)
    values ('{NEW_USER}', now());
    select raw_app_meta_data ->> 'northbound_access'
    from auth.users where id='{NEW_USER}';
    """
    if psql(sql=trigger_test) != "pending":
        raise AssertionError("New Auth users must be marked pending by the database trigger")

    approval_test = f"""
    update auth.users
       set raw_app_meta_data = raw_app_meta_data || '{{"northbound_access":"approved"}}'::jsonb
     where id='{OTHER}';
    set role authenticated;
    select set_config('request.jwt.claim.sub', '{OTHER}', false);
    do $$
    begin
      if not public.northbound_is_approved() then
        raise exception 'Approved account remains blocked';
      end if;
      if (select count(*) from public.planner_data) <> 1 then
        raise exception 'Approved account cannot read its own planner row';
      end if;
      if (select count(*) from storage.objects) <> 1 then
        raise exception 'Approved account cannot read its own private files';
      end if;
    end $$;
    reset role;
    """
    psql(sql=approval_test)
    print("NORTHBOUND approval migration test passed: operator backfill, pending trigger, 15 restrictive RLS policies, private Storage denial, owner isolation and approved-account access.")


if __name__ == "__main__":
    main()
