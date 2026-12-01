import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, edge, migration, stravaShared, stravaCallback, stravaDetail] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/manage-northbound-access/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201100000_northbound_manual_account_approval.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/_shared/strava.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/strava-callback/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/strava-activity-detail/index.ts", import.meta.url), "utf8"),
]);

test("registration requests approval and enforces a 12-character password", () => {
  assert.match(html, /NORTHBOUND_REGISTRATION_MODE\s*=\s*'approval'/);
  assert.match(html, /password\.length\s*<\s*12/);
  assert.match(html, /mindestens 12 Zeichen/);
});

test("pending signup never activates planner data", () => {
  assert.match(html, /if\(data\.session&&data\.user\)\{await northboundShowPending\(\);await cloudClient\.auth\.signOut\(\{scope:'local'\}\);\}/);
  assert.match(html, /async function northboundShowPending\(\)/);
  assert.doesNotMatch(html, /if\(data\.session&&data\.user\)\{await activateCloudUser\(data\.user\);\}/);
});

test("direct password login checks approval before activating planner data", () => {
  const start = html.indexOf("async function plannerLogin(e)");
  const end = html.indexOf("async function plannerLoginClick()", start);
  assert.ok(start >= 0 && end > start, "direct password-login function must exist");
  const login = html.slice(start, end);
  assert.match(login, /northboundCheckAccess\(data\.user\)/);
  assert.match(login, /access\.status!=='approved'/);
  assert.ok(login.indexOf("northboundCheckAccess") < login.indexOf("activateCloudUser"), "approval must precede planner activation");
});

test("restored and auth-listener sessions are checked before activation", () => {
  assert.match(html, /const access=await northboundCheckAccess\(data\.session\.user\)/);
  assert.match(html, /const access=await northboundCheckAccess\(session\.user\)/);
  assert.match(html, /if\(access\.status!=='approved'\)/);
});

test("owner queue is guarded in the UI and on the server", () => {
  assert.match(html, /if\(!panel\|\|!list\|\|!isReviewOwner\(\)\)return/);
  assert.match(edge, /if \(caller\.id !== OWNER_ID\)/);
  assert.match(edge, /callerClient\.auth\.getUser\(token\)/);
});

test("server requires confirmed email and only approves pending accounts", () => {
  assert.match(edge, /target\.app_metadata\?\.northbound_access !== "pending"/);
  assert.match(edge, /body\.action === "approve" && !target\.email_confirmed_at/);
  assert.match(edge, /northbound_reviewed_by: OWNER_ID/);
});

test("database defaults new accounts to pending and checks server-maintained app metadata", () => {
  assert.match(migration, /jsonb_build_object\('northbound_access', 'pending'\)/);
  assert.match(migration, /raw_app_meta_data ->> 'northbound_access' = 'approved'/);
  assert.match(migration, /create policy northbound_approved_access_required[\s\S]*?as restrictive/);
  assert.match(migration, /create policy northbound_approved_storage_access_required[\s\S]*?as restrictive/);
});

test("owner authorization is enforced in browser, Edge Function and database policy", () => {
  assert.match(html, /isReviewOwner\(\)/);
  const edgeOwner = edge.match(/const OWNER_ID = "([0-9a-f-]{36})"/i)?.[1];
  const dbOwner = migration.match(/auth\.uid\(\) = '([0-9a-f-]{36})'::uuid/i)?.[1];
  assert.ok(edgeOwner && dbOwner, "owner ID must be explicitly defined in server and database");
  assert.equal(edgeOwner, dbOwner, "owner ID differs between server and database");
});

test("all existing user-scoped Supabase tables are included in the approval gate", () => {
  for (const table of [
    "planner_data", "event_change_proposals", "event_push_subscriptions",
    "event_push_rate_limits", "strava_connections", "strava_oauth_states",
    "strava_activities", "strava_race_activity_links", "community_profiles",
    "community_trails", "community_trail_assets", "community_trail_favorites",
    "community_trail_reviews", "community_trail_comments", "community_reports",
  ]) assert.match(migration, new RegExp("'" + table + "'"));
});

test("privileged Strava endpoints reject accounts without server-side approval", () => {
  assert.match(stravaShared, /user\.id !== ownerId && user\.app_metadata\?\.northbound_access !== "approved"/);
  assert.match(stravaShared, /if \(error \|\| !data\.user\) return null/);
});

test("Strava activity detail uses the shared server-side approval guard", () => {
  assert.match(stravaDetail, /from "\.\.\/\_shared\/strava\.ts"/);
  assert.match(stravaDetail, /requireUser\(req\)/);
  assert.match(stravaDetail, /corsHeadersFor\(req\)/);
  assert.match(stravaDetail, /json\(data, status, req\)/);
});

test("Strava OAuth callback rechecks approval before privileged token storage", () => {
  assert.match(stravaCallback, /admin\.auth\.admin\.getUserById\(stateRow\.user_id\)/);
  assert.match(stravaCallback, /accountData\.user\.app_metadata\?\.northbound_access !== "approved"/);
  assert.ok(stravaCallback.indexOf("account_not_approved") < stravaCallback.indexOf("const token = await exchangeStravaToken"), "approval must be checked before exchanging and storing provider tokens");
});
