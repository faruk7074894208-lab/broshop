import { json, sb } from "./_bro.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") return json(res, { error: "Method not allowed" }, 405);
    const rows = await sb("sellers?select=id,store_name,slug,logo_url,status,description&status=eq.approved&order=created_at.desc&limit=50").catch(() => []);
    const out = [];
    for (const s of rows) {
      const cnt = await sb(`products?seller_id=eq.${s.id}&select=id`).catch(() => []);
      out.push({ ...s, product_count: cnt.length });
    }
    return json(res, out);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
