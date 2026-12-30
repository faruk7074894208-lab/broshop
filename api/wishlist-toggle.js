import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method !== "POST") return json(res, { error: "Method not allowed" }, 405);
    const body = getBody(req);
    const ex = await sb(`wishlists?user_id=eq.${me.id}&product_id=eq.${body.product_id}&select=id`);
    if (ex[0]) { await sb(`wishlists?id=eq.${ex[0].id}`, { method: "DELETE" }); return json(res, { ok: true, wishlisted: false }); }
    await sb("wishlists", { method: "POST", body: { user_id: me.id, product_id: body.product_id } });
    return json(res, { ok: true, wishlisted: true });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
