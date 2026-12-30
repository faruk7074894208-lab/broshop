import { json, sb, getUser, getBody } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    if (req.method !== "POST") return json(res, { error: "Method not allowed" }, 405);
    const url = new URL(req.url, "http://x");
    const body = getBody(req);
    const tid = body.ticket_id || url.searchParams.get("id") || "";
    if (!tid) return json(res, { error: "ticket_id is required." }, 400);
    const t = (await sb(`support_tickets?id=eq.${tid}&created_by=eq.${me.id}&select=id`).catch(() => []))[0];
    if (!t) return json(res, { error: "Ticket not found." }, 404);
    if (!String(body.body || "").trim()) return json(res, { error: "Message is required." }, 400);
    await sb("support_ticket_replies", { method: "POST", body: { ticket_id: tid, sender_role: "customer", sender_id: me.id, body: String(body.body) } }).catch(() => {});
    await sb(`support_tickets?id=eq.${tid}`, { method: "PATCH", body: { updated_at: new Date().toISOString() } }).catch(() => {});
    const reps = await sb(`support_ticket_replies?ticket_id=eq.${tid}&order=created_at.asc`).catch(() => []);
    return json(res, { ok: true, replies: reps });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
