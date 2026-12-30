import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method !== "POST") return json(res, { error: "Method not allowed" }, 405);
    const body = getBody(req);
    const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
    if (!carts[0]) return json(res, { error: "Cart is empty." }, 400);
    const prods = await sb(`products?id=eq.${body.product_id}&select=id`);
    if (!prods[0]) return json(res, { error: "Product unavailable." }, 400);
    await sb("wishlists", { method: "POST", prefer: "resolution=merge-duplicates", body: { user_id: me.id, product_id: body.product_id } }).catch(() => {});
    await sb(`cart_items?cart_id=eq.${carts[0].id}&product_id=eq.${body.product_id}`, { method: "DELETE" }).catch(() => {});
    return json(res, { ok: true, saved_for_later: true });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
