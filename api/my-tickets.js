import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method === "GET") {
      const rows = await sb(`support_tickets?created_by=eq.${me.id}&order=updated_at.desc&limit=50`).catch(() => []);
      const out = [];
      for (const t of rows) {
        const reps = await sb(`support_ticket_replies?ticket_id=eq.${t.id}&order=created_at.asc`).catch(() => []);
        out.push({ ...t, replies: reps });
      }
      return json(res, out);
    }
    if (req.method === "POST") {
      const body = getBody(req);
      if (!String(body.subject || "").trim()) return json(res, { error: "Subject is required." }, 400);
      let sellerId = null;
      if (body.seller_id) sellerId = body.seller_id;
      else if (body.order_id) { const it = (await sb(`order_items?order_id=eq.${body.order_id}&select=seller_id&limit=1`).catch(() => []))[0]; sellerId = it ? it.seller_id : null; }
      const rows = await sb("support_tickets", { method: "POST", body: { seller_id: sellerId, created_by: me.id, subject: String(body.subject).trim(), category: body.category || "general", priority: "normal", last_message: "", attachment_url: "" } });
      const t = rows[0];
      if (t && body.body) await sb("support_ticket_replies", { method: "POST", body: { ticket_id: t.id, sender_role: "customer", sender_id: me.id, body: String(body.body) } }).catch(() => {});
      return json(res, t || { ok: true }, 201);
    }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
