import { json, sb } from "./_bro.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") return json(res, { error: "Method not allowed" }, 405);
    const url = new URL(req.url, "http://x");
    const pid = url.searchParams.get("id") || "";
    const rows = await sb(`reviews?product_id=eq.${pid}&status=eq.published&order=created_at.desc&limit=100`).catch(() => []);
    const names = {};
    const out = [];
    for (const r of rows) {
      if (!names[r.user_id]) { const u = (await sb(`profiles?id=eq.${r.user_id}&select=display_name`).catch(() => []))[0]; names[r.user_id] = (u && u.display_name) || "Verified Customer"; }
      out.push({ ...r, user_name: names[r.user_id], verified_purchase: !!r.order_item_id });
    }
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    out.forEach((r) => { if (dist[r.rating] !== undefined) dist[r.rating]++; });
    const avg = out.length ? Math.round(out.reduce((a, r) => a + r.rating, 0) / out.length * 10) / 10 : 0;
    return json(res, { avg, count: out.length, distribution: dist, reviews: out });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
