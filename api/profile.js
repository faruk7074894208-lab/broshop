import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method === "GET") {
      const p = (await sb(`profiles?id=eq.${me.id}&select=*`).catch(() => []))[0] || {};
      return json(res, { user: { id: me.id, email: me.email, name: p.display_name || "", phone: p.phone || "", role: me.role } });
    }
    if (req.method === "POST") {
      const body = getBody(req);
      await sb(`profiles?id=eq.${me.id}`, { method: "PATCH", body: { display_name: body.name || "", phone: body.phone || "" } }).catch(() => {});
      return json(res, { user: { id: me.id, email: me.email, name: body.name || "", phone: body.phone || "", role: me.role } });
    }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
