import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    const url = new URL(req.url, "http://x");
    if (req.method === "GET") {
      const oid = url.searchParams.get("order_id") || "";
      if (!oid) return json(res, []);
      const o = (await sb(`orders?id=eq.${oid}&user_id=eq.${me.id}&select=id`).catch(() => []))[0];
      if (!o) return json(res, { error: "Order not found." }, 404);
      return json(res, await sb(`seller_messages?order_id=eq.${oid}&order=created_at.asc`).catch(() => []));
    }
    if (req.method === "POST") {
      const body = getBody(req);
      if (!body.order_id || !String(body.body || "").trim()) return json(res, { error: "order_id and message are required." }, 400);
      const o = (await sb(`orders?id=eq.${body.order_id}&user_id=eq.${me.id}&select=id`).catch(() => []))[0];
      if (!o) return json(res, { error: "Order not found." }, 404);
      const it = (await sb(`order_items?order_id=eq.${body.order_id}&select=seller_id&limit=1`).catch(() => []))[0];
      const rows = await sb("seller_messages", { method: "POST", body: { order_id: body.order_id, seller_id: it ? it.seller_id : null, customer_id: me.id, sender_role: "customer", body: String(body.body).slice(0, 2000) } });
      return json(res, rows[0] || { ok: true }, 201);
    }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
