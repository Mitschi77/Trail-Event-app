import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_ID = "a5d10e85-e559-4d44-9ee0-d8b8de08262f";
const corsHeaders = {
  // Every request is authenticated with a Supabase user token; CORS is not authorization.
  // Allow the GitHub Pages app and the NORTHBOUND custom domain.
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return respond({ error: "Anmeldung erforderlich." }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey) {
    return respond({ error: "Die Auth-Prüfung ist serverseitig nicht konfiguriert." }, 503);
  }

  const callerClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser(token);
  if (callerError || !caller) {
    return respond({ error: "Sitzung ungültig. Bitte erneut anmelden." }, 401);
  }

  let body: { action?: string; user_id?: string; page?: number };
  try {
    body = await req.json();
  } catch {
    return respond({ error: "Ungültige Anfrage." }, 400);
  }

  if (body.action === "my_status") {
    const status = caller.id === OWNER_ID
      ? "approved"
      : (caller.app_metadata?.northbound_access ?? "pending");
    return respond({ status });
  }

  if (caller.id !== OWNER_ID) {
    return respond({ error: "Keine Berechtigung für die Kontoverwaltung." }, 403);
  }
  if (!serviceRoleKey) {
    return respond({ error: "Die Kontoverwaltung ist serverseitig nicht konfiguriert." }, 503);
  }
  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (body.action === "list_pending") {
    const page = Number.isInteger(body.page) ? Math.max(1, Math.min(body.page!, 20)) : 1;
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) return respond({ error: "Anträge konnten nicht geladen werden." }, 502);
    const pending = (data.users || [])
      .filter((u) => u.id !== OWNER_ID && u.app_metadata?.northbound_access === "pending")
      .map((u) => ({
        id: u.id,
        email: u.email ?? "",
        created_at: u.created_at,
        email_confirmed_at: u.email_confirmed_at,
      }));
    return respond({ users: pending, page, has_more: (data.users || []).length === 100 });
  }

  if (body.action === "approve" || body.action === "reject") {
    const userId = typeof body.user_id === "string" ? body.user_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId) || userId === OWNER_ID) {
      return respond({ error: "Ungültiges Benutzerkonto." }, 400);
    }
    const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
    if (targetError || !targetData.user) return respond({ error: "Konto nicht gefunden." }, 404);
    const target = targetData.user;
    if (target.app_metadata?.northbound_access !== "pending") {
      return respond({ error: "Dieses Konto wartet nicht auf Freischaltung." }, 409);
    }
    if (body.action === "approve" && !target.email_confirmed_at) {
      return respond({ error: "Die E-Mail-Adresse muss zuerst bestätigt werden." }, 409);
    }
    const nextStatus = body.action === "approve" ? "approved" : "rejected";
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
      app_metadata: {
        ...target.app_metadata,
        northbound_access: nextStatus,
        northbound_reviewed_at: new Date().toISOString(),
        northbound_reviewed_by: OWNER_ID,
      },
    });
    if (updateError) return respond({ error: "Der Kontostatus konnte nicht gespeichert werden." }, 502);
    return respond({ success: true, user_id: userId, status: nextStatus });
  }

  return respond({ error: "Unbekannte Aktion." }, 400);
});
