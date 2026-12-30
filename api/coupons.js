import { json, sb } from "./_bro.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") return json(res, { error: "Method not allowed" }, 405);
    const rows = await sb("coupons?active=eq.true&order=created_at.desc&limit=50").catch(() => []);
    return json(res, rows.map((c) => ({ id: c.id, code: c.code, offer_type: c.offer_type, pct: c.pct, value: c.value, min_spend: c.min_spend, expires_at: c.expires_at, max_uses: c.max_uses, used: c.used || 0 })));
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
