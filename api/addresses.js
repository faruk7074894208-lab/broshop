import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method === "PATCH") {
      const body = getBody(req);
      const id = body.id; if (!id) return json(res, { error: "Address id is required." }, 400);
      const patch = {};
      ["recipient","phone","line1","line2","city","state","country"].forEach((f) => { if (body[f] !== undefined) patch[f] = body[f]; });
      if (body.pin) patch.postal_code = body.pin;
      if (body.is_default !== undefined) patch.is_default = !!body.is_default;
      const rows = await sb(`addresses?id=eq.${id}&user_id=eq.${me.id}`, { method: "PATCH", body: patch }).catch(() => []);
      return json(res, (rows && rows[0]) || { ok: true });
    }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
