import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method === "GET") {
      const rows = await sb(`returns?customer_id=eq.${me.id}&order=created_at.desc&limit=100`).catch(() => []);
      const out = [];
      for (const r of rows) {
        const o = (await sb(`orders?id=eq.${r.order_id}&select=order_number,status`).catch(() => []))[0] || {};
        out.push({ ...r, order_number: o.order_number || "" });
      }
      return json(res, out);
    }
    if (req.method === "POST") {
      const body = getBody(req);
      if (!body.order_id) return json(res, { error: "order_id is required." }, 400);
      const o = (await sb(`orders?id=eq.${body.order_id}&user_id=eq.${me.id}&select=id,user_id`).catch(() => []))[0];
      if (!o) return json(res, { error: "Order not found." }, 404);
      const items = await sb(`order_items?order_id=eq.${body.order_id}${body.order_item_id ? `&id=eq.${body.order_item_id}` : ""}&select=*`).catch(() => []);
      const it = items[0];
      if (!it) return json(res, { error: "Item not found in this order." }, 404);
      const refundAmt = Math.round((Number(body.refund_amount) || (Number(it.price_snapshot || 0) * (it.qty || 0))) * 100) / 100;
      const rows = await sb("returns", { method: "POST", body: { order_id: body.order_id, order_item_id: it.id, seller_id: it.seller_id || null, customer_id: me.id, reason: String(body.reason || "Customer return request").slice(0, 500), evidence_url: body.evidence_url || "", status: "requested", refund_amount: refundAmt, seller_note: body.description || "" } });
      if (it.seller_id) await sb("seller_notifications", { method: "POST", body: { seller_id: it.seller_id, type: "return", title: "New return request", body: String(body.reason || ""), link_view: "seller" } }).catch(() => {});
      return json(res, rows[0] || { ok: true }, 201);
    }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
