import { json, sb, getUser, getBody, inr } from "./_bro.js";
let res0;
async function chatHandler(req, me, res) {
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
}
async function securityHandler(req, me, res) {
  const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "";
  if (req.method === "GET") return json(res, { user: { id: me.id, email: me.email, role: me.role }, note: "Session is managed by Supabase Auth. Use a strong password you don't reuse elsewhere." });
  if (req.method === "POST") {
    const body = getBody(req);
    const newPw = String(body.new_password || body.password || "");
    if (newPw.length < 6) return json(res, { error: "New password must be at least 6 characters." }, 400);
    if (!SUPABASE_URL || !SERVICE) return json(res, { error: "Server not configured." }, 500);
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${me.id}`, { method: "PUT", headers: { apikey: SERVICE, authorization: `Bearer ${SERVICE}`, "content-type": "application/json" }, body: JSON.stringify({ password: newPw }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return json(res, { error: j.msg || j.message || "Password change failed." }, 400);
    return json(res, { ok: true, message: "Password changed." });
  }
  return json(res, { error: "Method not allowed" }, 405);
}
export default async function handler(req, res) {
  res0 = res;
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Guest-Id, X-Payment-Signature");
    res.setHeader("Access-Control-Max-Age", "86400");
    return res.end();
  }
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
    const url = new URL(req.url, "http://x");
    const path = url.pathname;
    if (path.endsWith("/chat") || path.endsWith("/my-messages") || path.endsWith("/chat.js") || path.endsWith("/my-messages.js")) return await chatHandler(req, me, res);
    if (path.endsWith("/seller-security-password") || path.endsWith("/seller-security") || path.endsWith("/seller-security.js") || path.endsWith("/seller-security-password.js")) return await securityHandler(req, me, res);
    if (path.endsWith("/wishlist-toggle") || path.endsWith("/wishlist-toggle.js")) {
      if (req.method !== "POST") return json(res, { error: "Method not allowed" }, 405);
      const body = getBody(req);
      const ex = await sb(`wishlists?user_id=eq.${me.id}&product_id=eq.${body.product_id}&select=id`);
      if (ex[0]) { await sb(`wishlists?id=eq.${ex[0].id}`, { method: "DELETE" }); return json(res, { ok: true, wishlisted: false }); }
      await sb("wishlists", { method: "POST", body: { user_id: me.id, product_id: body.product_id } });
      return json(res, { ok: true, wishlisted: true });
    }
    if (path.endsWith("/cart-save-later") || path.endsWith("/cart-save-later.js")) {
      if (req.method !== "POST") return json(res, { error: "Method not allowed" }, 405);
      const body = getBody(req);
      const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (!carts[0]) return json(res, { error: "Cart is empty." }, 400);
      const prods = await sb(`products?id=eq.${body.product_id}&select=id`);
      if (!prods[0]) return json(res, { error: "Product unavailable." }, 400);
      await sb("wishlists", { method: "POST", prefer: "resolution=merge-duplicates", body: { user_id: me.id, product_id: body.product_id } }).catch(() => {});
      await sb(`cart_items?cart_id=eq.${carts[0].id}&product_id=eq.${body.product_id}`, { method: "DELETE" }).catch(() => {});
      return json(res, { ok: true, saved_for_later: true });
    }
    if (path.endsWith("/checkout-quote") || path.endsWith("/checkout-quote.js")) {
      if (req.method !== "POST") return json(res, { error: "Method not allowed" }, 405);
      const body = getBody(req);
      const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (!carts[0]) return json(res, { error: "Cart is empty." }, 400);
      const cartItems = await sb(`cart_items?cart_id=eq.${carts[0].id}&select=*`);
      let subtotal = 0; const items = [];
      for (const ci of cartItems) {
        const pr = (await sb(`products?id=eq.${ci.product_id}&select=*`))[0];
        if (!pr) return json(res, { error: "A product in your cart is unavailable." }, 400);
        subtotal += Number(pr.price) * ci.qty;
        let sname = "BRO SHOP";
        if (pr.seller_id) { const sr = (await sb(`sellers?id=eq.${pr.seller_id}&select=store_name`).catch(() => []))[0]; sname = sr ? sr.store_name : "Seller"; }
        items.push({ product_id: pr.id, title: pr.title, price: Number(pr.price), qty: ci.qty, seller_name: sname, seller_id: pr.seller_id || null });
      }
      subtotal = inr(subtotal);
      let discount = 0;
      if (body.coupon) { const c = (await sb(`coupons?code=eq.${encodeURIComponent(String(body.coupon).toUpperCase())}&active=eq.true`))[0]; if (c && subtotal >= (Number(c.min_spend) || 0)) discount = inr(c.offer_type === "pct" ? subtotal * (Number(c.pct) / 100) : Number(c.value)); }
      const shipping = subtotal - discount >= 499 ? 0 : 49;
      const total = inr(subtotal - discount + shipping);
      const pin = body.pin || "";
      const cod_ok = total <= 50000 && /^[1-9][0-9]{5}$/.test(pin);
      return json(res, { items, subtotal, discount, shipping, total, cod_eligible: cod_ok, payment_method: body.payment_method || "cod" });
    }
    if (req.method === "GET") { const p = (await sb(`profiles?id=eq.${me.id}&select=*`).catch(() => []))[0] || {}; return json(res, { user: { id: me.id, email: me.email, name: p.display_name || "", phone: p.phone || "", role: me.role } }); }
    if (req.method === "POST") { const body = getBody(req); await sb(`profiles?id=eq.${me.id}`, { method: "PATCH", body: { display_name: body.name || "", phone: body.phone || "" } }).catch(() => {}); return json(res, { user: { id: me.id, email: me.email, name: body.name || "", phone: body.phone || "", role: me.role } }); }
    return json(res, { error: "Method not allowed" }, 405);
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
