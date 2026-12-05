// Caller checks for edge functions that must not be reachable by anonymous
// visitors. The public anon key ships in the site's JavaScript, so a function
// that merely has `verify_jwt = true` is still callable by anyone on the
// internet - gate the dangerous ones with this instead.
import { createClient } from "npm:@supabase/supabase-js@2";

const deny = (corsHeaders: Record<string, string>, error: string, status: number) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/**
 * Lets the request through when it comes from another edge function using the
 * service-role key, or from a signed-in admin/staff user. Otherwise returns the
 * Response to send back (401/403). Returns null when the caller is allowed.
 */
export async function requireServiceOrStaff(
  req: Request,
  corsHeaders: Record<string, string>,
): Promise<Response | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return deny(corsHeaders, "Missing auth", 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return deny(corsHeaders, "Server configuration error", 500);

  if (token === serviceKey) return null;

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: ures } = await userClient.auth.getUser();
  if (!ures?.user) return deny(corsHeaders, "Invalid session", 401);

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: isStaff } = await admin.rpc("has_any_role", {
    _user_id: ures.user.id,
    _roles: ["admin", "staff"],
  });
  if (!isStaff) return deny(corsHeaders, "Forbidden", 403);
  return null;
}

/**
 * True when a storefront request comes from the team: the caller's session
 * belongs to an admin/staff user, or `email` is an admin/staff account's email.
 * Used to keep automatic shopper alerts (browsing /retail, cart activity) for
 * real customers, engineers and affiliates only. Never throws; false on doubt.
 */
export async function isInternalTeam(req: Request, email?: string): Promise<boolean> {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) return false;
    const admin = createClient(supabaseUrl, serviceKey);
    const userIds = new Set<string>();

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (token && token !== anonKey && token !== serviceKey) {
      const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
      const { data: ures } = await userClient.auth.getUser();
      if (ures?.user?.id) userIds.add(ures.user.id);
    }

    const cleanEmail = String(email ?? "").trim().toLowerCase();
    if (cleanEmail.includes("@")) {
      const { data: profiles } = await admin.from("profiles").select("id").ilike("email", cleanEmail).limit(5);
      for (const p of profiles ?? []) if (p?.id) userIds.add(p.id as string);
    }

    if (userIds.size === 0) return false;
    const { data: roles } = await admin
      .from("user_roles")
      .select("user_id")
      .in("user_id", [...userIds])
      .in("role", ["admin", "staff"])
      .limit(1);
    return (roles?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

/** Escapes text for safe interpolation into an HTML email body. */
export const escapeHtml = (value: unknown): string =>
  String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
