import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, edge, migration, hardeningMigration, publicConfig, stravaDetail, deleteAccount, sw, stravaConnect, stravaSync, stravaCallback] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/manage-northbound-access/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261201100000_northbound_manual_account_approval.sql", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261202110000_northbound_private_access_functions.sql", import.meta.url), "utf8"),
  readFile(new URL("../northbound-public-config.js", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/strava-activity-detail/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/delete-own-account/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../sw.js", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/strava-connect/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/strava-sync/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/strava-callback/index.ts", import.meta.url), "utf8"),
]);

test("registration stays private until SMTP and Turnstile are configured", () => {
  assert.match(html, /NORTHBOUND_REGISTRATION_MODE\s*=\s*'private'/);
  assert.match(html, /function northboundRegistrationIsOpen\(\)\{return NORTHBOUND_REGISTRATION_MODE==='approval'\|\|NORTHBOUND_REGISTRATION_MODE==='open';\}/);
  assert.match(html, /password\.length\s*<\s*12/);
  assert.match(html, /mindestens 12 Zeichen/);
});

test("pending signup never activates personal planner data", () => {
  assert.match(html, /await northboundShowPending\(\);await cloudClient\.auth\.signOut\(\{scope:'local'\}\)/);
  assert.match(html, /async function northboundShowPending\(\)/);
});

test("direct password login checks approval before activating planner data", () => {
  const start = html.indexOf("async function plannerLogin(e)");
  const end = html.indexOf("async function plannerLoginClick()", start);
  assert.ok(start >= 0 && end > start);
  const login = html.slice(start, end);
  assert.ok(login.indexOf("northboundCheckAccess") < login.indexOf("activateCloudUser"));
});

test("restored and auth-listener sessions are checked before activation", () => {
  assert.match(html, /northboundCheckAccess\(data\.session\.user\)/);
  assert.match(html, /northboundCheckAccess\(session\.user\)/);
});

test("owner queue is guarded in the browser and on the server", () => {
  assert.match(html, /if\(!panel\|\|!list\|\|!isReviewOwner\(\)\)return/);
  assert.match(edge, /if \(caller\.id !== OWNER_ID\)/);
});

test("server requires confirmed email and only approves pending accounts", () => {
  assert.match(edge, /target\.app_metadata\?\.northbound_access !== "pending"/);
  assert.match(edge, /body\.action === "approve" && !target\.email_confirmed_at/);
});

test("new Auth users are marked pending by a server-side trigger", () => {
  assert.match(migration, /jsonb_build_object\('northbound_access', 'pending'\)/);
  assert.match(migration, /create trigger northbound_new_user_pending/);
});

test("owner authorization matches between Edge Function and database", () => {
  const edgeOwner = edge.match(/const OWNER_ID = "([0-9a-f-]{36})"/i)?.[1];
  const dbOwner = (migration + hardeningMigration).match(/auth\.uid\(\) = '([0-9a-f-]{36})'::uuid/i)?.[1];
  assert.ok(edgeOwner && dbOwner);
  assert.equal(edgeOwner, dbOwner);
});

test("all 15 existing user-scoped tables are covered by the approval gate", () => {
  for (const table of [
    "planner_data", "event_change_proposals", "event_push_subscriptions",
    "event_push_rate_limits", "strava_connections", "strava_oauth_states",
    "strava_activities", "strava_race_activity_links", "community_profiles",
    "community_trails", "community_trail_assets", "community_trail_favorites",
    "community_trail_reviews", "community_trail_comments", "community_reports",
  ]) assert.match(migration, new RegExp("'" + table + "'"));
});

test("restrictive database and Storage policies enforce approved access", () => {
  assert.match(migration, /create policy northbound_approved_access_required[\s\S]*?as restrictive/);
  assert.match(migration, /create policy northbound_approved_storage_access_required[\s\S]*?as restrictive/);
});

test("SECURITY DEFINER access helpers stay outside the public RPC schema", () => {
  assert.match(hardeningMigration, /create schema if not exists northbound_private/);
  assert.match(hardeningMigration, /create or replace function northbound_private\.is_approved\(\)/);
  assert.match(hardeningMigration, /grant execute on function northbound_private\.is_approved\(\) to authenticated/);
  assert.match(hardeningMigration, /revoke all on function northbound_private\.mark_new_user_pending\(\) from public, anon, authenticated/);
  assert.match(hardeningMigration, /drop function public\.northbound_is_approved\(\)/);
  assert.match(hardeningMigration, /drop function public\.northbound_mark_new_user_pending\(\)/);
  assert.match(hardeningMigration, /using \(northbound_private\.is_approved\(\)\)/);
});



test("public signup requires a configured Turnstile widget before account creation", () => {
  assert.match(html, /NORTHBOUND_TURNSTILE_SITE_KEY/);
  assert.match(publicConfig, /REPLACE_WITH_TURNSTILE_SITE_KEY/);
  assert.doesNotMatch(publicConfig, /(?:SECRET_KEY|SMTP_PASSWORD)\s*=/i);
  assert.match(html, /northboundPrepareCaptcha\(\)/);
  assert.match(html, /if\(!northboundCaptchaToken\)/);
});

test("Supabase signup receives the Turnstile token for server-side CAPTCHA verification", () => {
  assert.match(html, /options:\{emailRedirectTo:[^}]*captchaToken\}/);
  assert.match(html, /northboundCaptchaToken=''/);
  assert.match(html, /northboundCaptchaWidget/);
});


test("Strava activity detail uses the central approval guard and custom-domain CORS", () => {
  assert.match(stravaDetail, /requireUser\(req\)/);
  assert.match(stravaDetail, /corsHeadersFor\(req\)/);
  assert.match(stravaDetail, /json\(data, status, req\)/);
});


test("registration confirmation redirects to the NORTHBOUND custom domain", () => {
  assert.match(html, /emailRedirectTo:'https:\/\/northbound-endurance\.de\//);
  assert.doesNotMatch(html, /emailRedirectTo:'https:\/\/mitschi77\.github\.io\/Trail-Event-app\//);
});


test("account approval Edge Function allows only the configured NORTHBOUND origins", () => {
  assert.ok(edge.includes('"https://northbound-endurance.de"'));
  assert.ok(edge.includes('"https://www.northbound-endurance.de"'));
  assert.ok(edge.includes('"https://mitschi77.github.io"'));
  assert.match(edge, /allowedOrigins\.has\(origin\)/);
  assert.match(edge, /corsHeadersFor\(req\)/);
});


test("account deletion removes only the user's private Storage files before deleting Auth", () => {
  assert.match(deleteAccount, /removeStorageFiles\(admin, "trail-private-documents", privateFiles\)/);
  assert.match(deleteAccount, /\.list\(folder/);
  assert.match(deleteAccount, /\.remove\(batch\)/);
  assert.match(deleteAccount, /const remainingPrivateFiles = await listUserFiles\(admin, "trail-private-documents", user\.id\)/);
  assert.ok(deleteAccount.indexOf("admin.storage") < deleteAccount.indexOf("admin.auth.admin.deleteUser"));
  assert.match(html, /await clearPersonalDeviceDataAfterLogout\(\);await cloudClient\.auth\.signOut/);
});

test("account deletion removes community assets and restricted Strava race links first", () => {
  assert.match(deleteAccount, /\.from\("community_trail_assets"\)/);
  assert.match(deleteAccount, /removeStorageFiles\(admin, "community-trail-assets", communityFiles\)/);
  assert.match(deleteAccount, /listUserFiles\(admin, "community-trail-assets", user\.id\)/);
  assert.match(deleteAccount, /communityStorageFiles = await listUserFiles/);
  assert.match(deleteAccount, /new Set\(\[\.\.\.communityStorageFiles, \.\.\.communityMetadataFiles\]\)/);
  assert.match(deleteAccount, /remainingCommunityFiles = await listUserFiles\(admin, "community-trail-assets", user\.id\)/);
  assert.match(deleteAccount, /\.from\("community_trail_assets"\)[\s\S]*?\.delete\(\)/);
  assert.match(deleteAccount, /\.from\("strava_race_activity_links"\)[\s\S]*?\.delete\(\)/);
  assert.match(deleteAccount, /\.update\(\{ decided_by: null \}\)/);
  assert.match(deleteAccount, /\.update\(\{ published_by: null \}\)/);
  assert.ok(deleteAccount.indexOf("strava_race_activity_links") < deleteAccount.indexOf("admin.auth.admin.deleteUser"));
  assert.ok(deleteAccount.indexOf("community-trail-assets") < deleteAccount.indexOf("admin.auth.admin.deleteUser"));
});


test("service worker caches only the public app shell and event dates", () => {
  assert.match(sw, /trail-event-planner-v121/);
  assert.match(sw, /url\.pathname\.endsWith\('\/event-dates\.json'\)/);
  assert.match(sw, /const isAppCode =/);
  assert.match(sw, /Do not cache arbitrary same-origin GET responses/);
  assert.doesNotMatch(sw, /caches\.match\(request\)\.then\(cached => \{/);
});



test("logout removes private accommodation data and account-specific local backups", () => {
  assert.ok(html.includes("const CLOUD_KEYS=['trailPrivateBookingDocuments'"));
  assert.ok(html.includes("'trailPrivateBookings'"));
  const start = html.indexOf("async function clearPersonalDeviceDataAfterLogout()");
  const end = html.indexOf("async function plannerLogout()", start);
  assert.ok(start >= 0 && end > start);
  const cleanup = html.slice(start, end);
  assert.ok(cleanup.includes("const personalKeys=[...CLOUD_KEYS"));
  assert.ok(cleanup.includes("localStorage.removeItem(key)"));
  assert.ok(cleanup.includes("key?.startsWith('trailPlannerAccountBackup_v1_')"));
  assert.ok(cleanup.includes("sessionStorage.clear()"));
  assert.ok(cleanup.includes("retryPendingPreRestoreBackupDbDelete()"));
});

test("blocked IndexedDB cleanup is marked for retry instead of silently forgotten", () => {
  assert.ok(html.includes("request.onblocked=()=>{try{localStorage.setItem('northboundPendingBackupDbDelete','1')"));
  assert.ok(html.includes("localStorage.removeItem('northboundPendingBackupDbDelete')"));
  assert.ok(html.includes("if(localStorage.getItem('northboundPendingBackupDbDelete')==='1'){try{await retryPendingPreRestoreBackupDbDelete()"));
});


test("account switching isolates private planner data and verifies every local removal", () => {
  const start = html.indexOf("function switchPlannerAccountData(previousUserId,nextUserId)");
  const end = html.indexOf("let cloudActivationInFlight", start);
  assert.ok(start >= 0 && end > start);
  const switching = html.slice(start, end);
  assert.ok(switching.includes("const currentKeys=collectLocalPlannerData()"));
  assert.ok(switching.includes("const currentBackup={version:1,userId:previousUserId,keys:currentKeys"));
  assert.ok(switching.includes("[...CLOUD_KEYS,...auxiliaryKeys].forEach(key=>localStorage.removeItem(key))"));
  assert.ok(switching.includes("if(localStorage.getItem(key)!==null)throw new Error('Lokale Daten konnten nicht vollständig entfernt werden: '+key)"));
  assert.ok(switching.includes("validatePlannerSnapshot(nextBackup.keys)"));
  assert.ok(switching.includes("Wiederherstellung nicht bestätigt: '+key"));
  assert.ok(switching.indexOf("applyPlannerSnapshot(nextBackup.keys)") < switching.indexOf("localStorage.removeItem(nextBackupKey)"));
  assert.ok(switching.includes("Kontowechsel gestoppt. Der vorherige lokale Datenstand wurde wiederhergestellt"));
});

test("account switching preserves private booking documents in the correct account snapshot", () => {
  const start = html.indexOf("const CLOUD_KEYS=");
  const end = html.indexOf("];", start);
  assert.ok(start >= 0 && end > start);
  const keys = html.slice(start, end);
  assert.ok(keys.includes("'trailPrivateBookingDocuments'"));
  assert.ok(keys.includes("'trailPrivateBookings'"));
  assert.ok(keys.includes("'trailPrivateInvoices'"));
  assert.ok(keys.includes("'trailPrivateTravelCosts'"));
});


test("Strava activity and route caches are cleared between accounts and on logout", () => {
  assert.ok(html.includes("function resetStravaUserData(message="));
  const resetStart=html.indexOf("function resetStravaUserData(message=");
  const resetEnd=html.indexOf("async function loadStravaRoutePreview",resetStart);
  const reset=html.slice(resetStart,resetEnd);
  assert.ok(reset.includes("stravaDataGeneration++"));
  assert.ok(reset.includes("stravaActivityCache=[]"));
  assert.ok(reset.includes("stravaRoutePreviewCache.clear()"));
  assert.ok(reset.includes("stravaRoutePreviewMaps.clear()"));
  assert.ok(reset.includes("map.remove()"));
  assert.ok(reset.includes("stravaSetStatus(message)"));
  assert.ok(reset.includes("badge.hidden=true"));
  assert.ok(reset.includes("sync.hidden=true"));
  assert.ok(reset.includes("disconnect.hidden=true"));
  const switchingStart=html.indexOf("function switchPlannerAccountData(previousUserId,nextUserId)");
  const switchingEnd=html.indexOf("let cloudActivationInFlight",switchingStart);
  assert.ok(html.slice(switchingStart,switchingEnd).includes("resetStravaUserData("));
  const logoutStart=html.indexOf("async function clearPersonalDeviceDataAfterLogout()");
  const logoutEnd=html.indexOf("async function plannerLogout()",logoutStart);
  assert.ok(html.slice(logoutStart,logoutEnd).includes("resetStravaUserData("));
});

test("late Strava responses cannot repopulate the previous account's activity cache", () => {
  const start=html.indexOf("async function renderStravaActivities()");
  const end=html.indexOf("function stravaDecodePolyline",start);
  const render=html.slice(start,end);
  assert.ok(render.includes("const userId=cloudUser.id,generation=stravaDataGeneration"));
  assert.ok(render.includes("eq('user_id',userId)"));
  assert.ok(render.includes("generation!==stravaDataGeneration||cloudUser?.id!==userId||stravaDataUserId!==userId"));
  const previewStart=html.indexOf("async function loadStravaRoutePreview");
  const previewEnd=html.indexOf("function observeStravaRoutePreviews",previewStart);
  const preview=html.slice(previewStart,previewEnd);
  assert.ok(preview.includes("generation!==stravaDataGeneration||cloudUser?.id!==userId||stravaDataUserId!==userId"));
});


test("Strava connection status and disconnect operate only on the authenticated user's connection", () => {
  const statusStart=stravaConnect.indexOf('if (action === "status")');
  const disconnectStart=stravaConnect.indexOf('if (action === "disconnect")');
  assert.ok(statusStart>=0&&disconnectStart>statusStart);
  const status=stravaConnect.slice(statusStart,disconnectStart);
  const disconnect=stravaConnect.slice(disconnectStart);
  assert.ok(status.includes('.eq("user_id", user.id)'));
  assert.ok(disconnect.includes('.eq("user_id", user.id)'));
  assert.ok(disconnect.includes('.delete().eq("user_id", user.id)'));
});

test("Strava imports and OAuth callbacks remain bound to the initiating user", () => {
  assert.ok(stravaSync.includes("const user = await requireUser(req)"));
  assert.ok(stravaSync.includes("user_id: user.id"));
  assert.ok(stravaSync.includes('.eq("user_id", user.id)'));
  assert.ok(stravaCallback.includes("user_id: stateRow.user_id"));
  assert.ok(stravaCallback.includes("stateRow.user_id"));
});


test("cloud saves are bound to the initiating account and ignore stale responses", () => {
  assert.match(html, /var cloudSyncGeneration=0/);
  assert.match(html, /function invalidatePlannerCloudWork\(\)\{cloudSyncGeneration\+\+;clearTimeout\(cloudTimer\);cloudTimer=null;cloudSavePending=false;/);
  assert.match(html, /function isCurrentPlannerCloudContext\(userId,generation,client\)/);
  const start=html.indexOf("async function savePlannerCloud()");
  const end=html.indexOf("function queuePlannerCloudSave()",start);
  assert.ok(start>=0&&end>start);
  const save=html.slice(start,end);
  assert.ok(save.includes("userId=cloudUser.id,generation=cloudSyncGeneration"));
  assert.ok(save.includes(".eq('user_id',userId)"));
  assert.ok(save.includes("if(!isCurrentPlannerCloudContext(userId,generation,client))return false"));
  assert.ok(save.includes("if(!isCurrentPlannerCloudContext(userId,generation,client))return false;console.error"));
});

test("late cloud reads cannot apply another account's planner snapshot", () => {
  const start=html.indexOf("async function checkForRemotePlannerChanges()");
  const end=html.indexOf("function startCloudChangeChecks()",start);
  assert.ok(start>=0&&end>start);
  const check=html.slice(start,end);
  assert.ok(check.includes("userId=cloudUser.id,generation=cloudSyncGeneration"));
  assert.ok(check.includes(".eq('user_id',userId)"));
  assert.ok(check.includes("if(!isCurrentPlannerCloudContext(userId,generation,client))return"));
  assert.ok(check.indexOf("await savePreRestoreBackup")<check.indexOf("applyPlannerSnapshot(resolution.snapshot)"));
  const applyIndex=check.indexOf("applyPlannerSnapshot(resolution.snapshot)");
  assert.ok(check.slice(0,applyIndex).lastIndexOf("isCurrentPlannerCloudContext(userId,generation,client)")>=0);
});

test("account switch and logout invalidate queued and in-flight cloud work", () => {
  assert.match(html, /if\(previousUserId&&previousUserId!==user\.id\)\{cloudReady=false;invalidatePlannerCloudWork\(\);switchPlannerAccountData/);
  assert.match(html, /async function clearPersonalDeviceDataAfterLogout\(\)\{invalidatePlannerCloudWork\(\);/);
  assert.match(html, /else if\(event==='SIGNED_OUT'\)\{setCloudProfileIndicator\(false\);invalidatePlannerCloudWork\(\);/);
});


test("manual cloud overwrite is scoped to the initiating account and expected version", () => {
  const start=html.indexOf("async function useLocalDataAsCloud()");
  const end=html.indexOf("async function useCloudDataLocally()",start);
  assert.ok(start>=0&&end>start);
  const overwrite=html.slice(start,end);
  assert.ok(overwrite.includes("client=cloudClient,userId=cloudUser.id,generation=cloudSyncGeneration,expectedUpdatedAt=cloudUpdatedAt"));
  assert.ok(overwrite.includes(".eq('user_id',userId).eq('updated_at',expectedUpdatedAt)"));
  assert.ok(overwrite.includes("if(!isCurrentPlannerCloudContext(userId,generation,client))return"));
  assert.ok(overwrite.includes("const latest=await client.from('planner_data')"));
});

test("manual cloud restore cannot apply a stale response after account switch", () => {
  const start=html.indexOf("async function useCloudDataLocally()");
  const end=html.indexOf("function setCloudProfileIndicator",start);
  assert.ok(start>=0&&end>start);
  const restore=html.slice(start,end);
  assert.ok(restore.includes("client=cloudClient,userId=cloudUser.id,generation=cloudSyncGeneration"));
  assert.ok(restore.includes(".eq('user_id',userId)"));
  assert.ok(restore.includes("if(!isCurrentPlannerCloudContext(userId,generation,client))return"));
  const backup=restore.indexOf("await savePreRestoreBackup(previous)");
  const apply=restore.indexOf("applyPlannerSnapshot(restoredData)");
  assert.ok(backup>=0&&apply>backup);
  assert.ok(restore.slice(backup,apply).includes("isCurrentPlannerCloudContext(userId,generation,client)"));
  assert.ok(restore.slice(apply).includes("catch(e){if(!isCurrentPlannerCloudContext(userId,generation,client))return;"));
});


test("offline cloud recovery verifies the remote version before retrying local changes", () => {
  assert.match(html, /async function recoverPlannerCloudAfterReconnect\(\)/);
  const start=html.indexOf("async function recoverPlannerCloudAfterReconnect()");
  const end=html.indexOf("function startCloudChangeChecks()",start);
  assert.ok(start>=0&&end>start);
  const recovery=html.slice(start,end);
  assert.ok(recovery.indexOf("await checkForRemotePlannerChanges()") < recovery.indexOf("queuePlannerCloudSave()"));
  assert.ok(recovery.includes("if(!checked||!isCurrentPlannerCloudContext(userId,generation,client)||!cloudReady||cloudBusy)return"));
  assert.ok(recovery.includes("if(!localMatchesCloudBaseline())queuePlannerCloudSave()"));
  assert.match(html, /window\.addEventListener\('online',recoverPlannerCloudAfterReconnect\)/);
  const checkStart=html.indexOf("async function checkForRemotePlannerChanges()");
  const checkEnd=html.indexOf("async function recoverPlannerCloudAfterReconnect()",checkStart);
  const check=html.slice(checkStart,checkEnd);
  assert.ok(check.includes("return true;"));
  assert.ok(check.includes("return false;"));
  assert.ok(check.includes("if(resolution.conflicts.length){cloudReady=false"));
});
