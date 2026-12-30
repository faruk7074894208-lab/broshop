import { json, sb, getUser } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    const url = new URL(req.url, "http://x");
    const oid = url.searchParams.get("order_id") || "";
    const o = (await sb(`orders?id=eq.${oid}&user_id=eq.${me.id}&select=*`).catch(() => []))[0];
    if (!o) return json(res, { error: "Order not found." }, 404);
    const items = await sb(`order_items?order_id=eq.${oid}&select=*`).catch(() => []);
    const ships = await sb(`shipments?order_id=eq.${oid}&order=created_at.desc`).catch(() => []);
    const im2 = await sb("product_images?select=product_id,url,sort_order&order=sort_order.asc").catch(() => []);
    const imgm = {}; im2.forEach((i) => { if (!imgm[i.product_id]) imgm[i.product_id] = i.url; });
    const enriched = items.map((i) => ({ ...i, image: imgm[i.product_id] || "", title: i.title_snapshot || "" }));
    const sellerNames = {};
    for (const i of enriched) {
      if (i.seller_id && !sellerNames[i.seller_id]) { const sRow = (await sb(`sellers?id=eq.${i.seller_id}&select=store_name`).catch(() => []))[0]; sellerNames[i.seller_id] = sRow ? sRow.store_name : ""; }
      i.seller_name = i.seller_id ? sellerNames[i.seller_id] : "BRO SHOP";
    }
    return json(res, { order: o, items: enriched, shipments: ships });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
