import { json, sb, getUser } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { items: [] });
    const w = await sb(`wishlists?user_id=eq.${me.id}&select=*`).catch(() => []);
    const imgs = await sb("product_images?select=product_id,url,sort_order&order=sort_order.asc").catch(() => []);
    const im = {}; imgs.forEach((i) => { if (!im[i.product_id]) im[i.product_id] = i.url; });
    const inv = await sb("inventory?select=product_id,available").catch(() => []);
    const sm = Object.fromEntries(inv.map((i) => [i.product_id, i.available]));
    const out = [];
    for (const x of w) {
      const pr = (await sb(`products?id=eq.${x.product_id}&select=*`).catch(() => []))[0];
      if (!pr) continue;
      const rv = await sb(`reviews?product_id=eq.${pr.id}&status=eq.published&select=rating`).catch(() => []);
      const rating = rv.length ? Math.round(rv.reduce((a, r) => a + r.rating, 0) / rv.length * 10) / 10 : 0;
      const disc = pr.compare_at && pr.compare_at > pr.price ? Math.round((1 - pr.price / pr.compare_at) * 100) : 0;
      out.push({ ...pr, image: im[pr.id] || "", stock: sm[pr.id] ?? 0, rating, review_count: rv.length, discount_pct: disc, wished_at: x.created_at });
    }
    return json(res, { items: out });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
