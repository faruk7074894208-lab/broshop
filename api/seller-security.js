import { json, sb, getUser } from "./_bro.js";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const ANON = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method === "GET") {
      return json(res, { user: { id: me.id, email: me.email, role: me.role }, note: "Session is managed by Supabase Auth. Use a strong password you don't reuse elsewhere." });
    }
    if (req.method === "POST") {
      let body = {};
      try { body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {}); } catch { body = {}; }
      const newPw = String(body.new_password || body.password || "");
      if (newPw.length < 6) return json(res, { error: "New password must be at least 6 characters." }, 400);
      const tok = (req.headers.authorization || "").replace("Bearer ", "").trim();
      if (!tok || !SUPABASE_URL) return json(res, { error: "Sign in required." }, 401);
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: "PUT",
        headers: { apikey: ANON, authorization: `Bearer ${tok}`, "content-type": "application/json" },
        body: JSON.stringify({ password: newPw }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json(res, { error: j.msg || j.message || "Password change failed." }, 400);
      return json(res, { ok: true, message: "Password changed." });
    }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
