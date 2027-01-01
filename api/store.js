import { json, sb } from "./_bro.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") return json(res, { error: "Method not allowed" }, 405);
    const url = new URL(req.url, "http://x");
    const idOrSlug = (url.searchParams.get("id") || "").trim();
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let sRows = [];
    if (uuidRe.test(idOrSlug)) {
      sRows = await sb(`sellers?id=eq.${encodeURIComponent(idOrSlug)}&select=*&limit=1`).catch(() => []);
    } else if (idOrSlug) {
      sRows = await sb(`sellers?slug=eq.${encodeURIComponent(idOrSlug)}&select=*&limit=1`).catch(() => []);
    }
    const s = sRows[0];
    if (!s) return json(res, { error: "Store not found." }, 404);
    const prods = await sb(`products?seller_id=eq.${s.id}&status=eq.published&active=eq.true&order=created_at.desc&limit=100`).catch(() => []);
    const imgs = await sb("product_images?select=product_id,url,sort_order&order=sort_order.asc").catch(() => []);
    const im = {}; imgs.forEach((i) => { if (!im[i.product_id]) im[i.product_id] = i.url; });
    const inv = await sb("inventory?select=product_id,available").catch(() => []);
    const sm = Object.fromEntries(inv.map((i) => [i.product_id, i.available]));
    const items = prods.map((p) => ({ ...p, image: im[p.id] || "", stock: sm[p.id] ?? 0, seller_name: s.store_name, discount_pct: p.compare_at && p.compare_at > p.price ? Math.round((1 - p.price / p.compare_at) * 100) : 0, rating: 0, review_count: 0 }));
    return json(res, { seller: { id: s.id, store_name: s.store_name, slug: s.slug, logo_url: s.logo_url || "", banner_url: s.banner_url || "", description: s.description || "", business_hours: s.business_hours || "", return_policy: s.return_policy || "", shipping_policy: s.shipping_policy || "", status: s.status, commission_pct: s.commission_pct }, products: items });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
