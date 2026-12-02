import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function listUserFiles(admin: any, bucket: string, prefix: string) {
  const files: string[] = [];
  const walk = async (folder: string): Promise<void> => {
    let offset = 0;
    while (true) {
      const { data, error } = await admin.storage
        .from(bucket)
        .list(folder, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw new Error("Private Dateien konnten nicht vollständig ermittelt werden.");
      const entries = data || [];
      for (const entry of entries) {
        if (!entry.name || entry.name === "." || entry.name === "..") continue;
        const objectPath = folder ? folder + "/" + entry.name : entry.name;
        if (entry.id === null || entry.metadata === null) {
          await walk(objectPath);
        } else {
          files.push(objectPath);
        }
      }
      if (entries.length < 100) break;
      offset += entries.length;
    }
  };
  await walk(prefix);
  return files;
}

async function removeStorageFiles(admin: any, bucket: string, files: string[]) {
  for (let offset = 0; offset < files.length; offset += 100) {
    const batch = files.slice(offset, offset + 100);
    const { error } = await admin.storage.from(bucket).remove(batch);
    if (error) throw new Error("Private Dateien konnten nicht vollständig gelöscht werden.");
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) {
    return new Response(JSON.stringify({ error: "Anmeldung erforderlich." }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return new Response(JSON.stringify({ error: "Kontolöschung ist serverseitig nicht konfiguriert." }), {
      status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const caller = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: userError } = await caller.auth.getUser(token);
  if (userError || !user) {
    return new Response(JSON.stringify({ error: "Sitzung ungültig. Bitte erneut anmelden." }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const privateFiles = await listUserFiles(admin, "trail-private-documents", user.id);
    const { data: communityAssets, error: assetLookupError } = await admin
      .from("community_trail_assets")
      .select("bucket_id,storage_path")
      .eq("owner_id", user.id);
    if (assetLookupError) throw new Error("Community-Dateien konnten nicht vollständig ermittelt werden.");

    const communityMetadataFiles = (communityAssets || [])
      .filter((asset: any) => asset.bucket_id === "community-trail-assets" && typeof asset.storage_path === "string")
      .map((asset: any) => asset.storage_path);

    // Community uploads use the authenticated user's ID as their Storage prefix.
    // Scan the whole prefix as well as metadata so orphaned objects are not left behind.
    const communityStorageFiles = await listUserFiles(admin, "community-trail-assets", user.id);
    const communityFiles = Array.from(new Set([...communityStorageFiles, ...communityMetadataFiles]));

    await removeStorageFiles(admin, "trail-private-documents", privateFiles);
    await removeStorageFiles(admin, "community-trail-assets", communityFiles);

    const { error: assetDeleteError } = await admin
      .from("community_trail_assets")
      .delete()
      .eq("owner_id", user.id);
    if (assetDeleteError) throw new Error("Community-Dateieinträge konnten nicht vollständig gelöscht werden.");

    const remainingPrivateFiles = await listUserFiles(admin, "trail-private-documents", user.id);
    if (remainingPrivateFiles.length) {
      throw new Error("Es sind noch private Buchungs- oder E-Mail-Belege vorhanden. Das Konto wurde deshalb nicht gelöscht.");
    }
    const remainingCommunityFiles = await listUserFiles(admin, "community-trail-assets", user.id);
    if (remainingCommunityFiles.length) {
      throw new Error("Es sind noch Community-Dateien im Storage vorhanden. Das Konto wurde deshalb nicht gelöscht.");
    }

    const { data: remainingAssets, error: remainingAssetsError } = await admin
      .from("community_trail_assets")
      .select("storage_path")
      .eq("owner_id", user.id);
    if (remainingAssetsError || (remainingAssets || []).length) {
      throw new Error("Es sind noch Community-Dateieinträge vorhanden. Das Konto wurde deshalb nicht gelöscht.");
    }

    // Remove explicit activity links first: their FK to strava_activities is RESTRICT.
    const { error: raceLinksError } = await admin
      .from("strava_race_activity_links")
      .delete()
      .eq("user_id", user.id);
    if (raceLinksError) throw new Error("Strava-Wettkampfzuordnungen konnten nicht vollständig gelöscht werden.");

    // Keep published/reviewed proposal records intact while removing the account reference.
    const { error: decidedError } = await admin
      .from("event_change_proposals")
      .update({ decided_by: null })
      .eq("decided_by", user.id);
    if (decidedError) throw new Error("Prüfverweise konnten nicht anonymisiert werden.");

    const { error: publishedError } = await admin
      .from("event_change_proposals")
      .update({ published_by: null })
      .eq("published_by", user.id);
    if (publishedError) throw new Error("Veröffentlichungsverweise konnten nicht anonymisiert werden.");

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw new Error("Konto konnte nicht gelöscht werden.");

    return new Response(JSON.stringify({
      success: true,
      deleted_private_files: privateFiles.length,
      deleted_community_files: communityFiles.length,
    }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Account deletion failed", error instanceof Error ? error.message : "unknown");
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : "Kontolöschung fehlgeschlagen.",
    }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
