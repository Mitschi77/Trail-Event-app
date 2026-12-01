import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function listUserFiles(admin: ReturnType<typeof createClient>, userId: string) {
  const files: string[] = [];
  const walk = async (prefix: string): Promise<void> => {
    let offset = 0;
    while (true) {
      const { data, error } = await admin.storage
        .from("trail-private-documents")
        .list(prefix, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw new Error("Private Dokumente konnten nicht vollständig ermittelt werden.");
      const entries = data || [];
      for (const entry of entries) {
        if (!entry.name || entry.name === "." || entry.name === "..") continue;
        const path = prefix ? prefix + "/" + entry.name : entry.name;
        if (entry.id === null || entry.metadata === null) {
          await walk(path);
        } else {
          files.push(path);
        }
      }
      if (entries.length < 100) break;
      offset += entries.length;
    }
  };
  await walk(userId);
  return files;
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
    // Storage objects are not removed automatically with the Auth user.
    // Only the current user's own folder is enumerated and deleted.
    const files = await listUserFiles(admin, user.id);
    for (let offset = 0; offset < files.length; offset += 100) {
      const batch = files.slice(offset, offset + 100);
      const { error } = await admin.storage.from("trail-private-documents").remove(batch);
      if (error) throw new Error("Private Buchungs- und E-Mail-Belege konnten nicht vollständig gelöscht werden.");
    }

    const remaining = await listUserFiles(admin, user.id);
    if (remaining.length) {
      throw new Error("Es sind noch private Dateien vorhanden. Das Konto wurde deshalb nicht gelöscht.");
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw new Error("Konto konnte nicht gelöscht werden.");
    return new Response(JSON.stringify({ success: true, deleted_private_files: files.length }), {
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
