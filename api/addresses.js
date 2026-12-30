import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method === "GET") {
      return json(res, await sb(`addresses?user_id=eq.${me.id}&order=is_default.desc`));
    }
    if (req.method === "POST") {
      const body = getBody(req);
      const rows = await sb("addresses", { method: "POST", body: { user_id: me.id, recipient: body.recipient, phone: body.phone, line1: body.line1, line2: body.line2 || "", city: body.city, state: body.state, postal_code: body.pin || body.postal_code, is_default: !!body.is_default } });
      return json(res, rows[0] || { ok: true });
    }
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
