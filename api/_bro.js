// Shared helper for BRO SHOP extra endpoints (not a route itself)
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const ANON = process.env.SUPABASE_ANON_KEY || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ANON;

export function json(res, data, status = 200) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(data));
}
export async function sb(path, opts = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: opts.method || "GET",
    headers: {
      apikey: SERVICE, authorization: `Bearer ${SERVICE}`,
      "content-type": "application/json",
      prefer: opts.prefer || "return=representation",
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) throw new Error((j && (j.message || j.error)) || `Supabase ${r.status}`);
  return j;
}
export async function getUser(req) {
  const tok = (req.headers.authorization || "").replace("Bearer ", "").trim();
  if (!tok || !SUPABASE_URL) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, authorization: `Bearer ${tok}` } });
    if (!r.ok) return null;
    const u = await r.json();
    const roleRows = await sb(`user_roles?user_id=eq.${u.id}&select=role`).catch(() => []);
    let role = (roleRows && roleRows[0] && roleRows[0].role) || "customer";
    // Hard lock: ONLY the owner email can ever be admin (hacker-safe).
    if (role === "admin" && String(u.email || "").toLowerCase() !== "ebowepa734@gmail.com") role = "customer";
    if (String(u.email || "").toLowerCase() === "ebowepa734@gmail.com") role = "admin";
    return { id: u.id, email: u.email, role };
  } catch { return null; }
}
export const inr = (n) => Math.round(n * 100) / 100;
export function getBody(req) {
  try { return typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {}); } catch { return {}; }
}
