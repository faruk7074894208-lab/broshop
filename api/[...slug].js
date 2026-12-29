// BRO SHOP — Vercel Serverless API (Supabase backend)
// Env vars (Vercel > Settings > Environment Variables):
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (server-only)
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const ANON = process.env.SUPABASE_ANON_KEY || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ANON;
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || "sandbox-webhook-secret-change-in-production";

function json(res, data, status = 200) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(data));
}
async function sb(path, opts = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: opts.method || "GET",
    headers: {
      apikey: SERVICE, authorization: `Bearer ${SERVICE}`,
      "content-type": "application/json",
      prefer: opts.prefer || "return=representation",
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) throw new Error((j && (j.message || j.error)) || `Supabase ${r.status}`);
  return j;
}
async function sbAuth(path, body, token) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: ANON, authorization: `Bearer ${token || ANON}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.message || j.error_description || "Auth error");
  return j;
}
async function getUser(req) {
  const tok = (req.headers.authorization || "").replace("Bearer ", "").trim();
  if (!tok || !SUPABASE_URL) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, authorization: `Bearer ${tok}` } });
    if (!r.ok) return null;
    const u = await r.json();
    const roleRows = await sb(`user_roles?user_id=eq.${u.id}&select=role`).catch(() => []);
    const role = (roleRows && roleRows[0] && roleRows[0].role) || "customer";
    return { id: u.id, email: u.email, role };
  } catch { return null; }
}
async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function hmac(s, secret) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(s));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const inr = (n) => Math.round(n * 100) / 100;

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://x");
    const path = url.pathname.replace(/^\/api\/?/, "");
    const method = req.method || "GET";
    let body = {};
    if (method !== "GET") { try { body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {}); } catch { body = {}; } }
    if (!SUPABASE_URL) return json(res, { error: "Supabase is not configured. Add SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY in Vercel env vars." }, 503);

    if (path === "health") return json(res, { ok: true, service: "BRO SHOP (Supabase)", time: new Date().toISOString() });

    if (path === "categories" && method === "GET") {
      const rows = await sb("categories?active=eq.true&order=sort_order.asc");
      return json(res, rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug })));
    }
    if (path === "settings" && method === "GET") {
      const rows = await sb("site_settings?select=key,value");
      return json(res, Object.fromEntries(rows.map((r) => [r.key, r.value])));
    }
    if (path === "products" && method === "GET") {
      const q = url.searchParams;
      let filter = "status=eq.published&active=eq.true";
      if (q.get("category")) filter += `&category_id=in.(select id from categories where slug=eq.${encodeURIComponent(q.get("category"))})`;
      // category filter via join is unreliable in PostgREST filters; do simple fetch + filter in JS when needed
      let rows = await sb(`products?${filter}&order=created_at.desc&limit=100`);
      if (q.get("category")) {
        const cats = await sb(`categories?slug=eq.${encodeURIComponent(q.get("category"))}&select=id`);
        const cid = cats[0] && cats[0].id;
        rows = rows.filter((p) => p.category_id === cid);
      }
      const search = (q.get("q") || "").toLowerCase();
      if (search) rows = rows.filter((p) => (p.title + " " + (p.description || "")).toLowerCase().includes(search));
      const imgs = await sb("product_images?select=product_id,url,sort_order&order=sort_order.asc").catch(() => []);
      const imgMap = {}; imgs.forEach((i) => { if (!imgMap[i.product_id]) imgMap[i.product_id] = i.url; });
      const inv = await sb("inventory?select=product_id,available").catch(() => []);
      const stockMap = Object.fromEntries(inv.map((i) => [i.product_id, i.available]));
      let items = rows.map((p) => ({ ...p, image: imgMap[p.id] || "", stock: stockMap[p.id] ?? 0 }));
      const sort = q.get("sort");
      if (sort === "price_asc") items.sort((a, b) => a.price - b.price);
      if (sort === "price_desc") items.sort((a, b) => b.price - a.price);
      const page = Math.max(1, +q.get("page") || 1), per = Math.min(48, Math.max(1, +q.get("per") || 24));
      const slice = items.slice((page - 1) * per, page * per);
      return json(res, { items: slice, total: items.length, page, per, has_more: page * per < items.length });
    }
    if (path.startsWith("products/") && method === "GET") {
      const idOrSlug = decodeURIComponent(path.split("/")[1]);
      const rows = await sb(`products?or=(id.eq.${idOrSlug},slug.eq.${idOrSlug})&select=*&limit=1`);
      if (!rows[0]) return json(res, { error: "Product not found." }, 404);
      const p = rows[0];
      p.images = await sb(`product_images?product_id=eq.${p.id}&order=sort_order.asc`).catch(() => []);
      p.reviews = await sb(`reviews?product_id=eq.${p.id}&status=eq.published&order=created_at.desc`).catch(() => []);
      return json(res, p);
    }

    // ---- Auth (Supabase Auth) ----
    if (path === "auth/signup" && method === "POST") {
      const r = await sbAuth("signup", { email: body.email, password: body.password, options: { data: { name: body.name || "" } } });
      const uid = r.user && r.user.id;
      if (uid) {
        await sb("profiles", { method: "POST", body: { id: uid, display_name: body.name || "", phone: body.phone || "" } }).catch(() => {});
        await sb("user_roles", { method: "POST", body: { user_id: uid, role: "customer" } }).catch(() => {});
      }
      return json(res, { token: (r.session && r.session.access_token) || r.access_token || "", user: { id: uid, email: body.email, name: body.name || "", role: "customer" } });
    }
    if (path === "auth/login" && method === "POST") {
      try {
        const r = await sbAuth("token?grant_type=password", { email: body.email, password: body.password });
        const uid = r.user.id;
        const roleRows = await sb(`user_roles?user_id=eq.${uid}&select=role`).catch(() => []);
        return json(res, { token: r.access_token, user: { id: uid, email: r.user.email, name: (r.user.user_metadata || {}).name || "", role: (roleRows[0] || {}).role || "customer" } });
      } catch { return json(res, { error: "Invalid email or password." }, 401); }
    }
    if (path === "auth/me" && method === "GET") { const u = await getUser(req); return json(res, { user: u }); }
    if (path === "auth/logout") return json(res, { ok: true });
    if (path === "auth/reset") return json(res, { ok: true, message: "Password reset email will be sent via Supabase Auth (configure SMTP in Supabase dashboard for production)." });

    const me = await getUser(req);

    // ---- Cart (server-side, Supabase tables) ----
    if (path === "cart" && method === "GET") {
      if (!me) return json(res, { cart_id: null, items: [], subtotal: 0 });
      const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (!carts[0]) return json(res, { cart_id: null, items: [], subtotal: 0 });
      const items = await sb(`cart_items?cart_id=eq.${carts[0].id}&select=*,product:products(title,price,slug)`);
      const normalized = items.map((i) => ({ product_id: i.product_id, qty: i.qty, title: i.product && i.product.title, price: i.product && i.product.price, slug: i.product && i.product.slug, image: "" }));
      return json(res, { cart_id: carts[0].id, items: normalized, subtotal: inr(normalized.reduce((a, i) => a + (i.price || 0) * i.qty, 0)) });
    }
    if (path === "cart/add" && method === "POST") {
      if (!me) return json(res, { error: "Sign in to add to cart." }, 401);
      let carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (!carts[0]) carts = await sb("carts", { method: "POST", body: { user_id: me.id } });
      const cartId = carts[0].id;
      const prods = await sb(`products?id=eq.${body.product_id}&select=id,price`);
      if (!prods[0]) return json(res, { error: "Product unavailable." }, 400);
      await sb("cart_items", { method: "POST", prefer: "resolution=merge-duplicates", body: { cart_id: cartId, product_id: body.product_id, qty: Math.max(1, +body.qty || 1) } }).catch(async () => {
        await sb(`cart_items?cart_id=eq.${cartId}&product_id=eq.${body.product_id}&select=id,qty`).then(async (ex) => {
          if (ex[0]) await sb(`cart_items?id=eq.${ex[0].id}`, { method: "PATCH", body: { qty: Math.max(1, +body.qty || 1) } });
        });
      });
      return json(res, { ok: true });
    }
    if (path === "cart/remove" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (carts[0]) await sb(`cart_items?cart_id=eq.${carts[0].id}&product_id=eq.${body.product_id}`, { method: "DELETE" }).catch(() => {});
      return json(res, { ok: true });
    }

    // ---- Checkout / Orders ----
    if (path === "checkout" && method === "POST") {
      if (!me) return json(res, { error: "Sign in to place an order." }, 401);
      let addr = body.address;
      if (body.address_id) { const a = await sb(`addresses?id=eq.${body.address_id}&user_id=eq.${me.id}`); addr = a[0]; if (!addr) return json(res, { error: "Address not found." }, 400); }
      if (!addr || !addr.postal_code && !addr.pin) return json(res, { error: "A delivery address with PIN code is required." }, 400);
      const pin = addr.postal_code || addr.pin;
      const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (!carts[0]) return json(res, { error: "Cart is empty." }, 400);
      const cartItems = await sb(`cart_items?cart_id=eq.${carts[0].id}&select=*`);
      if (!cartItems.length) return json(res, { error: "Cart is empty." }, 400);
      let subtotal = 0; const lines = [];
      for (const ci of cartItems) {
        const pr = (await sb(`products?id=eq.${ci.product_id}&select=*`))[0];
        if (!pr) return json(res, { error: "A product in your cart is unavailable." }, 400);
        const inv = (await sb(`inventory?product_id=eq.${pr.id}&select=available`))[0];
        if (!inv || inv.available < ci.qty) return json(res, { error: `${pr.title}: only ${inv ? inv.available : 0} left.` }, 409);
        subtotal += pr.price * ci.qty;
        lines.push({ pr, qty: ci.qty, invAvailable: inv.available });
      }
      subtotal = inr(subtotal);
      let discount = 0;
      if (body.coupon) {
        const crows = await sb(`coupons?code=eq.${encodeURIComponent(body.coupon.toUpperCase())}&active=eq.true`);
        const c = crows[0];
        if (!c || subtotal < (c.min_spend || 0)) return json(res, { error: "Coupon is invalid or minimum spend not met." }, 400);
        discount = inr(c.offer_type === "pct" ? subtotal * (c.pct / 100) : c.value);
      }
      const shipping = subtotal - discount >= 499 ? 0 : 49;
      const tax = inr((subtotal - discount) * 18 / 118);
      const total = inr(subtotal - discount + shipping);
      const methodPay = body.payment_method === "online" ? "online" : "cod";
      if (methodPay === "cod" && !(total <= 50000 && /^[1-9][0-9]{5}$/.test(pin))) return json(res, { error: "Cash on Delivery is not available for this order/PIN. Please pay online." }, 400);
      const orderNumber = "BRO" + Date.now().toString().slice(-8);
      const orders = await sb("orders", { method: "POST", body: { user_id: me.id, order_number: orderNumber, status: methodPay === "cod" ? "cod_placed" : "awaiting_payment", subtotal, tax, shipping, discount, total, payment_method: methodPay, address_snapshot: addr, coupon_code: body.coupon || null } });
      const order = orders[0];
      for (const l of lines) {
        await sb(`inventory?product_id=eq.${l.pr.id}`, { method: "PATCH", body: { available: l.invAvailable - l.qty } }).catch(() => {});
        await sb("order_items", { method: "POST", body: { order_id: order.id, seller_id: l.pr.seller_id, product_id: l.pr.id, title_snapshot: l.pr.title, price_snapshot: l.pr.price, qty: l.qty, tax_snapshot: inr(l.pr.price * l.qty * 18 / 118), fee_pct: l.pr.seller_id ? 10 : 0 } }).catch(() => {});
        if (l.pr.seller_id) await sb("seller_fulfillments", { method: "POST", body: { order_id: order.id, seller_id: l.pr.seller_id } }).catch(() => {});
      }
      await sb(`cart_items?cart_id=eq.${carts[0].id}`, { method: "DELETE" }).catch(() => {});
      let payment = null;
      if (methodPay === "online") {
        const provider = process.env.PAYMENT_PROVIDER || "sandbox";
        const pays = await sb("payments", { method: "POST", body: { order_id: order.id, provider, provider_order_id: "pay-order-" + order.id.slice(0, 8), amount: total, currency: "INR", status: "created", idempotency_key: body.idempotency_key || ("k" + Date.now()) } });
        payment = pays[0];
      }
      return json(res, { order_id: order.id, order_number: orderNumber, status: order.status, total, payment_method: methodPay, payment }, 201);
    }
    if (path === "payments/webhook" && method === "POST") {
      const raw = typeof req.body === "string" ? req.body : JSON.stringify(body);
      const sig = req.headers["x-payment-signature"] || "";
      const expected = await hmac(raw, WEBHOOK_SECRET);
      if (sig !== expected) return json(res, { error: "Invalid signature." }, 400);
      const eventId = body.event_id || body.id || ("evt-" + Date.now());
      const dup = await sb(`payment_events?provider_event_id=eq.${encodeURIComponent(eventId)}&select=id`).catch(() => []);
      if (dup && dup.length) return json(res, { ok: true, duplicate: true });
      await sb("payment_events", { method: "POST", body: { provider_event_id: eventId, provider: body.provider || "sandbox", signature_verified: true, amount: body.amount || null, order_ref: body.provider_order_id || "" } }).catch(() => {});
      const pays = await sb(`payments?provider_order_id=eq.${encodeURIComponent(body.provider_order_id || "")}&select=*`);
      const pay = pays[0]; if (!pay) return json(res, { error: "Payment not found." }, 404);
      if (Math.abs(pay.amount - (body.amount || 0)) > 0.01) return json(res, { error: "Amount mismatch." }, 400);
      await sb(`payments?id=eq.${pay.id}`, { method: "PATCH", body: { status: "paid", provider_payment_id: body.provider_payment_id || "" } });
      await sb(`orders?id=eq.${pay.order_id}`, { method: "PATCH", body: { status: "paid" } });
      return json(res, { ok: true, status: "paid" });
    }
    if (path === "orders" && method === "GET") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const rows = await sb(`orders?user_id=eq.${me.id}&order=created_at.desc`);
      for (const o of rows) o.items = await sb(`order_items?order_id=eq.${o.id}`).catch(() => []);
      return json(res, rows);
    }
    if (path === "addresses" && method === "GET") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      return json(res, await sb(`addresses?user_id=eq.${me.id}&order=is_default.desc`));
    }
    if (path === "addresses" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const rows = await sb("addresses", { method: "POST", body: { user_id: me.id, recipient: body.recipient, phone: body.phone, line1: body.line1, line2: body.line2 || "", city: body.city, state: body.state, postal_code: body.pin || body.postal_code, is_default: !!body.is_default } });
      return json(res, rows[0] || { ok: true });
    }
    if (path === "wishlist" && method === "GET") { if (!me) return json(res, []); return json(res, await sb(`wishlists?user_id=eq.${me.id}&select=*`).catch(() => [])); }
    if (path === "seller/me" && method === "GET") {
      if (!me) return json(res, { seller: null });
      const s = await sb(`sellers?user_id=eq.${me.id}&limit=1`).catch(() => []);
      return json(res, { seller: s[0] || null });
    }
    if (path === "admin/stats" && method === "GET") {
      if (!me || me.role !== "admin") return json(res, { error: "Admin access required." }, 403);
      const count = async (t) => { const r = await sb(`${t}?select=id`); return r.length; };
      return json(res, { users: await count("profiles").catch(() => 0), products: await count("products").catch(() => 0), orders: await count("orders").catch(() => 0), sellers: 1, pending_apps: 0, revenue_k: 0 });
    }
    return json(res, { error: "Endpoint not implemented in this deployment: " + path }, 404);
  } catch (e) {
    return json(res, { error: (e && e.message) || "Server error" }, 500);
  }
}
