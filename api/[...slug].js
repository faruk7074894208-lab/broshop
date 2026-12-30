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
    const method = req.method || "GET";
    let path = (req.__broPath || url.pathname.replace(/^\/api\/?/, "")).replace(/^\//, "");
    if (!path.includes("/")) {
      const _q = url.searchParams;
      if (path === "product") path = "products/" + (_q.get("id") || "");
      else if (path === "orders-action") path = "orders/" + encodeURIComponent(_q.get("id") || "") + "/" + (_q.get("act") || "");
      else if (path === "addresses-delete") path = "addresses/" + encodeURIComponent(_q.get("id") || "");
      else if (path === "seller-products" && method === "POST" && _q.get("id")) path = "seller/products/" + encodeURIComponent(_q.get("id")) + (_q.get("act") ? "/" + encodeURIComponent(_q.get("act")) : "");
      else if (method === "POST" && _q.get("id") && ["seller-shipments","seller-returns","seller-coupons","seller-reviews","seller-staff","seller-tickets"].includes(path)) path = path.replace("-", "/") + "/" + encodeURIComponent(_q.get("id"));
      else if (path.includes("-")) path = path.replace(/-/g, "/");
    }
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
      if (!body.email || !body.password) return json(res, { error: "Email and password are required." }, 400);
      let r;
      if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        // Create an already-confirmed user via Admin API (no confirmation email -> no rate limit).
        const ar = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
          method: "POST",
          headers: { apikey: SERVICE, authorization: `Bearer ${SERVICE}`, "content-type": "application/json" },
          body: JSON.stringify({ email: body.email, password: body.password, email_confirm: true, user_metadata: { name: body.name || "" } }),
        });
        const aj = await ar.json().catch(() => ({}));
        if (!ar.ok) {
          const msg = aj.msg || aj.message || aj.error_description || "Signup failed";
          if (ar.status === 422 || /already|exists|registered/i.test(msg)) return json(res, { error: "An account with this email already exists." }, 409);
          return json(res, { error: msg }, ar.status >= 500 ? 500 : 400);
        }
        const created = aj.user || aj;
        try {
          r = await sbAuth("token?grant_type=password", { email: body.email, password: body.password });
        } catch { r = { user: created, access_token: "" }; }
        if (!r.user && created) r.user = created;
      } else {
        r = await sbAuth("signup", { email: body.email, password: body.password, options: { data: { name: body.name || "" } } });
      }
      const uid = (r.user && r.user.id) || (r.session && r.session.user && r.session.user.id);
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
      const count = async (q) => { const r = await sb(q); return r.length; };
      const revRows = await sb("orders?status=eq.paid&select=total").catch(() => []);
      const sellersAll = await sb("sellers?select=id,status").catch(() => []);
      const pendApps = await sb("seller_applications?status=eq.pending&select=id").catch(() => []);
      return json(res, { users: await count("profiles?select=id").catch(() => 0), products: await count("products?select=id").catch(() => 0), orders: await count("orders?select=id").catch(() => 0), sellers: sellersAll.filter((s) => s.status === "approved").length, pending_apps: pendApps.length, revenue_k: Math.round(revRows.reduce((a,o)=>a+Number(o.total||0),0)*100)/100 });
    }
    // ---- Extra endpoints used by the storefront ----
    if (path === "profile" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      await sb(`profiles?id=eq.${me.id}`, { method: "PATCH", body: { display_name: body.name || "", phone: body.phone || "" } }).catch(() => {});
      return json(res, { user: { id: me.id, email: me.email, name: body.name || "", phone: body.phone || "", role: me.role } });
    }
    if (path === "checkout/quote" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const carts = await sb(`carts?user_id=eq.${me.id}&order=created_at.desc&limit=1`);
      if (!carts[0]) return json(res, { error: "Cart is empty." }, 400);
      const cartItems = await sb(`cart_items?cart_id=eq.${carts[0].id}&select=*`);
      let subtotal = 0; const items = [];
      for (const ci of cartItems) {
        const pr = (await sb(`products?id=eq.${ci.product_id}&select=*`))[0];
        if (!pr) return json(res, { error: "A product in your cart is unavailable." }, 400);
        subtotal += Number(pr.price) * ci.qty;
        items.push({ product_id: pr.id, title: pr.title, price: Number(pr.price), qty: ci.qty });
      }
      subtotal = inr(subtotal);
      let discount = 0;
      if (body.coupon) {
        const c = (await sb(`coupons?code=eq.${encodeURIComponent(String(body.coupon).toUpperCase())}&active=eq.true`))[0];
        if (c && subtotal >= (Number(c.min_spend) || 0)) discount = inr(c.offer_type === "pct" ? subtotal * (Number(c.pct) / 100) : Number(c.value));
      }
      const shipping = subtotal - discount >= 499 ? 0 : 49;
      const total = inr(subtotal - discount + shipping);
      const pin = body.pin || "";
      const cod_ok = total <= 50000 && /^[1-9][0-9]{5}$/.test(pin);
      return json(res, { items, subtotal, discount, shipping, total, cod_eligible: cod_ok, payment_method: body.payment_method || "cod" });
    }
    if (path === "wishlist/toggle" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const ex = await sb(`wishlists?user_id=eq.${me.id}&product_id=eq.${body.product_id}&select=id`);
      if (ex[0]) { await sb(`wishlists?id=eq.${ex[0].id}`, { method: "DELETE" }); return json(res, { ok: true, wishlisted: false }); }
      await sb("wishlists", { method: "POST", body: { user_id: me.id, product_id: body.product_id } });
      return json(res, { ok: true, wishlisted: true });
    }
    if (path === "wishlist" && method === "GET") {
      if (!me) return json(res, []);
      const w = await sb(`wishlists?user_id=eq.${me.id}&select=*`).catch(() => []);
      const out = [];
      for (const x of w) { const pr = (await sb(`products?id=eq.${x.product_id}&select=*`)).catch(() => []); if (pr[0]) out.push(pr[0]); }
      return json(res, out);
    }
    if (path === "reviews" && method === "GET") {
      const pid = url.searchParams.get("product_id");
      const rows = await sb(`reviews?${pid ? `product_id=eq.${pid}&` : ""}status=eq.published&order=created_at.desc`);
      return json(res, rows);
    }
    if (path === "reviews" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const rows = await sb("reviews", { method: "POST", body: { user_id: me.id, product_id: body.product_id, rating: Math.min(5, Math.max(1, +body.rating || 5)), text: body.text || "", status: "published" } });
      return json(res, rows[0] || { ok: true });
    }
    if (path.startsWith("addresses/") && method === "DELETE") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const id = decodeURIComponent(path.split("/")[1]);
      await sb(`addresses?id=eq.${id}&user_id=eq.${me.id}`, { method: "DELETE" });
      return json(res, { ok: true });
    }
    if (path.startsWith("orders/") && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const parts = path.split("/");
      const oid = decodeURIComponent(parts[1]); const act = parts[2];
      const o = (await sb(`orders?id=eq.${oid}&user_id=eq.${me.id}`))[0];
      if (!o) return json(res, { error: "Order not found." }, 404);
      if (act === "simulate-pay") {
        const pays = await sb(`payments?order_id=eq.${oid}&select=*`).catch(() => []);
        if (pays[0]) await sb(`payments?id=eq.${pays[0].id}`, { method: "PATCH", body: { status: "paid" } }).catch(() => {});
        await sb(`orders?id=eq.${oid}`, { method: "PATCH", body: { status: "paid" } }).catch(() => {});
        return json(res, { ok: true, status: "paid" });
      }
      const map = { cancel: "cancelled", return: "return_requested" };
      if (map[act]) { await sb(`orders?id=eq.${oid}`, { method: "PATCH", body: { status: map[act] } }).catch(() => {}); return json(res, { ok: true, status: map[act] }); }
      return json(res, { error: "Unknown order action." }, 400);
    }
    if (path === "seller/apply" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const slug = (body.store_name || "store").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + String(Date.now()).slice(-4);
      const rows = await sb("seller_applications", { method: "POST", body: { applicant_id: me.id, store_name: body.store_name, slug, contact: body.contact || "", phone: body.phone || "", email: body.email || me.email, gstin: body.gstin || null, address: body.address || "", status: "pending" } });
      return json(res, rows[0] || { ok: true });
    }
    const mySeller = async () => {
      if (!me) return null;
      const mine = await sb(`sellers?user_id=eq.${me.id}&select=*`).catch(() => []);
      return mine[0] || null;
    };
    const sellerGuard = async (res) => {
      if (!me) { json(res, { error: "Sign in required." }, 401); return null; }
      const s = await mySeller();
      if (!s && me.role !== "admin") { json(res, { error: "Seller account not found. Apply first and wait for approval." }, 403); return null; }
      return s; // null means admin acting without own seller row
    };
    const EXTRA_PRODUCT_FIELDS = ["short_description","brand","barcode","color","size","material","warranty","weight","dimensions","purchase_cost","min_stock_alert","shipping_info","tax_info","seo_title","seo_description","tags","subcategory","category_id"];
    const pickExtras = (src, base = {}) => { for (const f of EXTRA_PRODUCT_FIELDS) if (src[f] !== undefined) base[f] = src[f] === "" ? null : src[f]; return base; };
    const inr2 = (n) => Math.round(Number(n || 0) * 100) / 100;

    if (path === "seller/dashboard" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const sid = s ? s.id : null;
      const now = new Date();
      const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const ranges = {
        today: [startOfDay(now).toISOString(), now.toISOString()],
        yesterday: [startOfDay(new Date(now - 864e5)).toISOString(), startOfDay(now).toISOString()],
        last7: [new Date(now - 7 * 864e5).toISOString(), now.toISOString()],
        last30: [new Date(now - 30 * 864e5).toISOString(), now.toISOString()],
        thisMonth: [new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), now.toISOString()],
        lastMonth: [new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(), new Date(now.getFullYear(), now.getMonth(), 1).toISOString()],
        all: [new Date(0).toISOString(), now.toISOString()],
      };
      const q = url.searchParams;
      const rangeName = ranges[q.get("range")] ? q.get("range") : "last30";
      let [from, to] = ranges[rangeName];
      if (q.get("from") && q.get("to")) { from = new Date(q.get("from")).toISOString(); to = new Date(q.get("to") + "T23:59:59").toISOString(); }
      const itemRows = await sb(`order_items?${sid ? `seller_id=eq.${sid}&` : ""}created_at=gte.${from}&created_at=lte.${to}&select=*,product:products(title)`).catch(() => []);
      // enrich gross from orders
      let totalRevenue = 0, totalCommission = 0, orderCount = 0, qtySold = 0;
      const byDay = {}; const byStatus = {}; const topProducts = {}; const customers = new Set();
      const orderIds = [...new Set(itemRows.map((i) => i.order_id).filter(Boolean))];
      const orderMap = {};
      for (let i = 0; i < orderIds.length; i += 50) {
        const chunk = orderIds.slice(i, i + 50).join(",");
        const ords = await sb(`orders?id=in.(${chunk})&select=id,order_number,status,payment_method,total,subtotal,created_at,user_id,address_snapshot`).catch(() => []);
        ords.forEach((o) => { orderMap[o.id] = o; });
      }
      for (const it of itemRows) {
        const o = orderMap[it.order_id] || {};
        const gross = inr2((it.price_snapshot || 0) * (it.qty || 0));
        const fee = inr2(gross * ((it.fee_pct || 10) / 100));
        totalRevenue += gross; totalCommission += fee; qtySold += it.qty || 0;
        if (o.user_id) customers.add(o.user_id);
        const day = (o.created_at || it.created_at || "").slice(0, 10);
        if (day) byDay[day] = (byDay[day] || 0) + gross;
        const st = it.fulfillment_status || it.status || o.status || "placed";
        byStatus[st] = (byStatus[st] || 0) + 1;
        const key = it.title_snapshot || (it.product && it.product.title) || "Product";
        topProducts[key] = (topProducts[key] || 0) + (it.qty || 0);
      }
      orderCount = Object.keys(orderMap).length;
      const paidOrders = Object.values(orderMap).filter((o) => ["paid", "shipped", "delivered"].includes(o.status));
      const todaysRevenue = inr2(itemRows.filter((i) => (i.created_at || "").slice(0, 10) === now.toISOString().slice(0, 10)).reduce((a, i) => a + (i.price_snapshot || 0) * (i.qty || 0), 0));
      const monthRevenue = inr2(itemRows.filter((i) => { const d = new Date(i.created_at); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }).reduce((a, i) => a + (i.price_snapshot || 0) * (i.qty || 0), 0));
      // products / stock
      const prods = sid ? await sb(`products?seller_id=eq.${sid}&select=id,title,status,active,min_stock_alert`).catch(() => []) : await sb(`products?select=id,title,status,active,min_stock_alert`).catch(() => []);
      const invRows = await sb(`inventory?select=product_id,available`).catch(() => []);
      const stockMap = Object.fromEntries(invRows.map((i) => [i.product_id, i.available]));
      const activeProducts = prods.filter((p) => p.status === "published" && p.active !== false).length;
      const outStock = prods.filter((p) => (stockMap[p.id] ?? 0) <= 0).length;
      const lowStock = prods.filter((p) => { const st = stockMap[p.id] ?? 0; return st > 0 && st <= (p.min_stock_alert || 5); }).length;
      // ratings
      const pids = prods.map((p) => p.id);
      let avgRating = 0;
      if (pids.length) {
        const revs = await sb(`reviews?product_id=in.(${pids.join(",")})&status=eq.published&select=rating`).catch(() => []);
        if (revs.length) avgRating = Math.round((revs.reduce((a, r) => a + r.rating, 0) / revs.length) * 10) / 10;
      }
      // balances: earnings = gross - commission on paid-ish orders; pending = not yet paid; paid out = payouts paid
      const payouts = sid ? await sb(`seller_payouts?seller_id=eq.${sid}&order=created_at.desc`).catch(() => []) : [];
      const paidOut = inr2(payouts.filter((p) => p.status === "paid").reduce((a, p) => a + Number(p.amount || 0), 0));
      const pendingPayoutReq = inr2(payouts.filter((p) => p.status === "requested").reduce((a, p) => a + Number(p.amount || 0), 0));
      const availableBalance = inr2(Math.max(0, totalRevenue - totalCommission - paidOut - pendingPayoutReq));
      const pendingPayments = inr2(itemRows.filter((i) => { const o = orderMap[i.order_id] || {}; return !["paid", "shipped", "delivered"].includes(o.status); }).reduce((a, i) => a + (i.price_snapshot || 0) * (i.qty || 0), 0));
      const salesSeries = Object.entries(byDay).sort().map(([date, revenue]) => ({ date, revenue: inr2(revenue) }));
      const topSelling = Object.entries(topProducts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title, qty]) => ({ title, qty }));
      return json(res, {
        range: rangeName, from, to,
        totalRevenue: inr2(totalRevenue), todaysRevenue, monthRevenue,
        totalOrders: orderCount, qtySold,
        pendingOrders: byStatus["placed"] || 0, processingOrders: (byStatus["processing"] || 0) + (byStatus["confirmed"] || 0),
        completedOrders: byStatus["delivered"] || 0, cancelledOrders: byStatus["cancelled"] || 0,
        totalProducts: prods.length, activeProducts, outOfStock: outStock, lowStock,
        totalCustomers: customers.size, avgRating,
        availableBalance, pendingPayments, totalCommission: inr2(totalCommission),
        paidOut, pendingPayoutRequests: pendingPayoutReq,
        salesSeries, orderStatus: byStatus, topSelling,
        recentOrders: Object.values(orderMap).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 8),
        recentTransactions: itemRows.slice(0, 8).map((i) => ({ title: i.title_snapshot || "", qty: i.qty, amount: inr2((i.price_snapshot || 0) * (i.qty || 0)), created_at: i.created_at, status: i.fulfillment_status || i.status || "" })),
      });
    }

    if (path === "seller/earnings" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const sid = s ? s.id : null;
      const items = await sb(`order_items?${sid ? `seller_id=eq.${sid}&` : ""}select=*,product:products(title)&order=created_at.desc&limit=200`).catch(() => []);
      const rows = items.map((i) => { const gross = inr2((i.price_snapshot || 0) * (i.qty || 0)); const comm = inr2(gross * ((i.fee_pct || 10) / 100)); return { id: i.id, order_id: i.order_id, title: i.title_snapshot || (i.product && i.product.title) || "", qty: i.qty, gross, commission: comm, earning: inr2(gross - comm), fee_pct: i.fee_pct || 10, status: i.fulfillment_status || i.status || "", created_at: i.created_at }; });
      const payouts = sid ? await sb(`seller_payouts?seller_id=eq.${sid}&order=created_at.desc`).catch(() => []) : [];
      return json(res, { earnings: rows, payouts, totalEarning: inr2(rows.reduce((a, r) => a + r.earning, 0)), totalCommission: inr2(rows.reduce((a, r) => a + r.commission, 0)) });
    }

    if (path === "seller/payouts" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = s ? await sb(`seller_payouts?seller_id=eq.${s.id}&order=created_at.desc`).catch(() => []) : [];
      return json(res, rows);
    }
    if (path === "seller/payouts/request" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      const amount = inr2(body.amount);
      if (!(amount > 0)) return json(res, { error: "Enter a valid payout amount." }, 400);
      if (s.payout_threshold && amount < Number(s.payout_threshold)) return json(res, { error: `Minimum payout is ₹${s.payout_threshold}.` }, 400);
      const rows = await sb("seller_payouts", { method: "POST", body: { seller_id: s.id, amount, currency: "INR", status: "requested", method: body.method || "bank_transfer", note: body.note || "" } });
      return json(res, rows[0] || { ok: true }, 201);
    }

    if (path === "seller/store" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      if (!s) return json(res, { seller: null });
      return json(res, { seller: { ...s, bank_account_number: s.bank_account_number ? "••••" + String(s.bank_account_number).slice(-4) : "", bank_account_number_masked: true } });
    }
    if (path === "seller/store" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      const patch = {};
      ["store_name","description","phone","email","address","gstin","pan","logo_url","banner_url","bank_name","bank_account_name","bank_ifsc","business_hours","return_policy","shipping_policy","seo_title","seo_description"].forEach((f) => { if (body[f] !== undefined) patch[f] = body[f]; });
      if (body.social_links !== undefined) patch.social_links = typeof body.social_links === "string" ? (()=>{try{return JSON.parse(body.social_links)||{};}catch{return{};}})() : (body.social_links || {});
      if (body.bank_account_number) patch.bank_account_number = String(body.bank_account_number).replace(/\D/g, "");
      if (body.payout_threshold !== undefined) patch.payout_threshold = Number(body.payout_threshold) || 500;
      if (body.kyc_document_url) { patch.kyc_document_url = body.kyc_document_url; if (s.kyc_status === "pending") patch.kyc_status = "submitted"; }
      patch.updated_at = new Date().toISOString();
      const rows = await sb(`sellers?id=eq.${s.id}`, { method: "PATCH", body: patch });
      return json(res, rows[0] || { ok: true });
    }

    if (path === "seller/inventory" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const prods = s ? await sb(`products?seller_id=eq.${s.id}&order=created_at.desc&select=id,title,sku,barcode,status,active,min_stock_alert`).catch(() => []) : await sb(`products?order=created_at.desc&select=id,title,sku,barcode,status,active,min_stock_alert&limit=100`).catch(() => []);
      const inv = await sb(`inventory?select=*`).catch(() => []);
      const im = Object.fromEntries(inv.map((i) => [i.product_id, i]));
      const hist = s ? await sb(`inventory_history?seller_id=eq.${s.id}&order=created_at.desc&limit=30`).catch(() => []) : [];
      return json(res, { items: prods.map((p) => ({ ...p, stock: im[p.id] ? im[p.id].available : 0, reserved: im[p.id] ? im[p.id].reserved : 0 })), history: hist });
    }
    if (path === "seller/inventory/adjust" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const pid = body.product_id; const delta = parseInt(body.qty, 10);
      if (!pid || Number.isNaN(delta) || delta === 0) return json(res, { error: "Product and a non-zero quantity are required." }, 400);
      const cond = s ? `&seller_id=eq.${s.id}` : "";
      const prod = (await sb(`products?id=eq.${pid}${cond}&select=id,title`).catch(() => []))[0];
      if (!prod) return json(res, { error: "Product not found." }, 404);
      const inv = (await sb(`inventory?product_id=eq.${pid}&select=*`).catch(() => []))[0];
      const cur = inv ? inv.available : 0;
      const next = Math.max(0, cur + delta);
      const applied = next - cur;
      if (inv) await sb(`inventory?id=eq.${inv.id}`, { method: "PATCH", body: { available: next } });
      else await sb("inventory", { method: "POST", body: { product_id: pid, available: next } });
      await sb("inventory_history", { method: "POST", body: { product_id: pid, seller_id: s ? s.id : null, change_qty: applied, reason: body.reason || "manual_adjustment", ref: body.ref || "", created_by: me.id } }).catch(() => {});
      return json(res, { ok: true, stock: next });
    }

    if (path === "seller/fulfillments" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const allowed = ["confirmed","processing","ready_to_ship","shipped","out_for_delivery","delivered","cancelled","return_requested","returned","refund_pending","refunded"];
      if (!allowed.includes(body.status)) return json(res, { error: "Invalid fulfillment status." }, 400);
      if (!body.order_id) return json(res, { error: "order_id is required." }, 400);
      const cond = s ? `seller_id=eq.${s.id}` : "id=neq.null";
      const items = await sb(`order_items?order_id=eq.${body.order_id}&${cond}`).catch(() => []);
      if (!items.length) return json(res, { error: "No items from your store in this order." }, 404);
      await sb(`order_items?order_id=eq.${body.order_id}&${cond}`, { method: "PATCH", body: { fulfillment_status: body.status, status: body.status, ...(body.tracking_number ? { tracking_number: body.tracking_number } : {}), ...(body.carrier ? { carrier: body.carrier } : {}) } }).catch(() => {});
      await sb(`seller_fulfillments?order_id=eq.${body.order_id}&${cond}`, { method: "PATCH", body: { status: body.status, ...(body.tracking_number ? { tracking: body.tracking_number } : {}), ...(body.carrier ? { carrier: body.carrier } : {}) } }).catch(() => {});
      // restock on cancel/return
      if (body.status === "cancelled" || body.status === "returned") {
        for (const it of items) {
          const inv = (await sb(`inventory?product_id=eq.${it.product_id}&select=*`).catch(() => []))[0];
          if (inv) await sb(`inventory?id=eq.${inv.id}`, { method: "PATCH", body: { available: inv.available + (it.qty || 0) } }).catch(() => {});
          await sb("inventory_history", { method: "POST", body: { product_id: it.product_id, seller_id: s ? s.id : it.seller_id, change_qty: it.qty || 0, reason: "restock_" + body.status, ref: body.order_id, created_by: me.id } }).catch(() => {});
        }
      }
      return json(res, { ok: true, status: body.status });
    }

    if (path === "seller/messages" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const oid = url.searchParams.get("order_id");
      const q = oid ? `order_id=eq.${oid}&` : "";
      const rows = await sb(`seller_messages?${q}${s ? `seller_id=eq.${s.id}&` : ""}order=created_at.asc&limit=200`).catch(() => []);
      return json(res, rows);
    }
    if (path === "seller/messages" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      if (!body.order_id || !String(body.body || "").trim()) return json(res, { error: "order_id and message are required." }, 400);
      const items = await sb(`order_items?order_id=eq.${body.order_id}&seller_id=eq.${s.id}&select=id,order_id`).catch(() => []);
      if (!items.length) return json(res, { error: "This order has no items from your store." }, 403);
      const ord = (await sb(`orders?id=eq.${body.order_id}&select=id,user_id`).catch(() => []))[0];
      const rows = await sb("seller_messages", { method: "POST", body: { order_id: body.order_id, seller_id: s.id, customer_id: ord ? ord.user_id : null, sender_role: "seller", body: String(body.body).trim() } });
      return json(res, rows[0] || { ok: true }, 201);
    }

    if (path === "seller/products" && method === "GET") {
      if (!me) return json(res, []);
      const mine = await sb(`sellers?user_id=eq.${me.id}&select=id`);
      if (!mine[0] && me.role !== "admin") return json(res, []);
      const q = mine[0] ? `seller_id=eq.${mine[0].id}` : "id=neq.null";
      const rows = await sb(`products?${q}&order=created_at.desc`);
      const inv = await sb("inventory?select=product_id,available").catch(() => []);
      const sm = Object.fromEntries(inv.map((i) => [i.product_id, i.available]));
      const imgs = await sb(`product_images?select=product_id,url,sort_order&order=sort_order.asc`).catch(() => []);
      const imgMap = {}; imgs.forEach((i) => { if (!imgMap[i.product_id]) imgMap[i.product_id] = i.url; });
      return json(res, rows.map((r) => ({ ...r, stock: sm[r.id] ?? 0, image: imgMap[r.id] || "" })));
    }
    if (path === "seller/products" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const mine = await sb(`sellers?user_id=eq.${me.id}&select=id`);
      if (!mine[0] && me.role !== "admin") return json(res, { error: "Seller account not found. Apply first and wait for approval." }, 403);
      const imgUrls = Array.isArray(body.image_urls) ? body.image_urls.filter(Boolean) : [];
      if (imgUrls.length < 3) return json(res, { error: "Seller products need at least 3 photos. Please upload 3 to 12 photos." }, 400);
      if (imgUrls.length > 12) return json(res, { error: "Maximum 12 photos allowed per product." }, 400);
      const slug = (body.slug || body.title || "product").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + String(Date.now()).slice(-4);
      const createBody = pickExtras(body, { owner_type: "seller", seller_id: mine[0] ? mine[0].id : null, title: body.title, slug, description: body.short_description ? `${body.short_description}${body.description ? "\n" + body.description : ""}` : (body.description || ""), status: body.status === "draft" ? "draft" : "published", price: Number(body.price) || 0, compare_at: body.compare_at ? Number(body.compare_at) : null, sku: body.sku || ("BS-" + slug.slice(0, 12).toUpperCase()), active: body.active !== undefined ? !!body.active : true });
      const rows = await sb("products", { method: "POST", body: createBody });
      const prod = rows[0];
      if (prod) {
        await sb("inventory", { method: "POST", body: { product_id: prod.id, available: Math.max(0, +body.stock || 0) } }).catch(() => {});
        if (+body.stock) await sb("inventory_history", { method: "POST", body: { product_id: prod.id, seller_id: mine[0] ? mine[0].id : null, change_qty: +body.stock, reason: "initial_stock", created_by: me.id } }).catch(() => {});
        for (let i = 0; i < imgUrls.length; i++) {
          await sb("product_images", { method: "POST", body: { product_id: prod.id, url: imgUrls[i], alt_text: prod.title, sort_order: i } }).catch(() => {});
        }
      }
      return json(res, prod || { ok: true });
    }
    if (path === "seller/products/bulk" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const items = Array.isArray(body.items) ? body.items : [];
      let updated = 0;
      for (const it of items) {
        if (!it.product_id) continue;
        const cond = s ? `&seller_id=eq.${s.id}` : "";
        const patch = {};
        if (it.price !== undefined) patch.price = Number(it.price) || 0;
        if (it.status !== undefined) patch.status = it.status === "published" ? "published" : it.status === "archived" ? "archived" : "draft";
        if (it.active !== undefined) patch.active = !!it.active;
        if (Object.keys(patch).length) { await sb(`products?id=eq.${it.product_id}${cond}`, { method: "PATCH", body: patch }).catch(() => {}); updated++; }
        if (it.stock !== undefined) {
          const inv = (await sb(`inventory?product_id=eq.${it.product_id}&select=*`).catch(() => []))[0];
          const next = Math.max(0, +it.stock || 0);
          if (inv) await sb(`inventory?id=eq.${inv.id}`, { method: "PATCH", body: { available: next } }).catch(() => {});
          else await sb("inventory", { method: "POST", body: { product_id: it.product_id, available: next } }).catch(() => {});
          await sb("inventory_history", { method: "POST", body: { product_id: it.product_id, seller_id: s ? s.id : null, change_qty: next - (inv ? inv.available : 0), reason: "bulk_stock_update", created_by: me.id } }).catch(() => {});
        }
      }
      return json(res, { ok: true, updated });
    }

    if (path === "seller/products/import" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const csv = String(body.csv || "");
      if (!csv.trim()) return json(res, { error: "CSV content is required." }, 400);
      const lines = csv.split(/\r?\n/).filter((l) => l.trim());
      const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const need = ["title", "price"];
      for (const n of need) if (!header.includes(n)) return json(res, { error: `CSV must include columns: ${need.join(", ")} (title,price,...)` }, 400);
      const errors = []; let created = 0;
      for (let li = 1; li < lines.length; li++) {
        const cells = lines[li].split(",").map((c) => c.trim());
        const row = {}; header.forEach((h, i) => { row[h] = cells[i] || ""; });
        if (!row.title) { errors.push(`Line ${li + 1}: title missing`); continue; }
        const slug = row.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + String(Date.now() + li).slice(-6);
        const imgs = (row.image_urls || row.images || "").split(";").map((x) => x.trim()).filter(Boolean);
        if (imgs.length < 3) { errors.push(`Line ${li + 1} "${row.title}": needs at least 3 photos (image_urls separated by ;)`); continue; }
        if (imgs.length > 12) { errors.push(`Line ${li + 1} "${row.title}": max 12 photos`); continue; }
        const createBody = pickExtras(row, { owner_type: "seller", seller_id: s ? s.id : null, title: row.title, slug, description: row.description || row.short_description || "", status: row.status === "draft" ? "draft" : "published", price: Number(row.price) || 0, compare_at: row.compare_at ? Number(row.compare_at) : null, sku: row.sku || ("BS-" + slug.slice(0, 12).toUpperCase()), active: true });
        try {
          const rows = await sb("products", { method: "POST", body: createBody });
          const prod = rows[0];
          if (prod) {
            await sb("inventory", { method: "POST", body: { product_id: prod.id, available: Math.max(0, +row.stock || 0) } }).catch(() => {});
            for (let i = 0; i < Math.min(12, imgs.length); i++) await sb("product_images", { method: "POST", body: { product_id: prod.id, url: imgs[i], alt_text: prod.title, sort_order: i } }).catch(() => {});
            created++;
          }
        } catch (e) { errors.push(`Line ${li + 1}: ${e.message}`); }
      }
      return json(res, { ok: true, created, errors });
    }

    if (path.startsWith("seller/products/") && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      const parts = path.split("/");
      const id = decodeURIComponent(parts[2]);
      const sub = parts[3] || "";
      const mine = await sb(`sellers?user_id=eq.${me.id}&select=id`);
      const cond = mine[0] ? `seller_id=eq.${mine[0].id}` : (me.role === "admin" ? "id=neq.null" : "id=eq.null");
      const existing = (await sb(`products?id=eq.${id}&${cond}&select=*`).catch(() => []))[0];
      if (!existing) return json(res, { error: "Product not found." }, 404);

      if (sub === "duplicate") {
        const slug = (existing.title || "product").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-copy-" + String(Date.now()).slice(-4);
        const { id: _x, created_at: _c, updated_at: _u, ...rest } = existing;
        const rows = await sb("products", { method: "POST", body: { ...rest, title: existing.title + " (copy)", slug, sku: existing.sku ? String(existing.sku).slice(0, 18) + "-C" + String(Date.now()).slice(-3) : null, status: "draft" } }).catch(() => []);
        const copy = rows && rows[0];
        if (copy) {
          const imgs = await sb(`product_images?product_id=eq.${id}&order=sort_order.asc`).catch(() => []);
          for (const im of imgs) await sb("product_images", { method: "POST", body: { product_id: copy.id, url: im.url, alt_text: im.alt_text, sort_order: im.sort_order } }).catch(() => {});
          const inv = (await sb(`inventory?product_id=eq.${id}&select=available`).catch(() => []))[0];
          await sb("inventory", { method: "POST", body: { product_id: copy.id, available: inv ? inv.available : 0 } }).catch(() => {});
          return json(res, copy, 201);
        }
        return json(res, { error: "Could not duplicate product." }, 500);
      }

      if (sub === "archive" || body.action === "archive") {
        await sb(`products?id=eq.${id}&${cond}`, { method: "PATCH", body: { status: "archived", active: false } }).catch(() => {});
        return json(res, { ok: true, archived: true });
      }

      const patch = pickExtras(body, {});
      if (body.title !== undefined) patch.title = body.title;
      if (body.description !== undefined) patch.description = body.description;
      if (body.price !== undefined) patch.price = Number(body.price) || 0;
      if (body.compare_at !== undefined) patch.compare_at = body.compare_at ? Number(body.compare_at) : null;
      if (body.sku !== undefined) patch.sku = body.sku || null;
      if (body.status !== undefined) patch.status = body.status === "published" ? "published" : body.status === "archived" ? "archived" : "draft";
      if (body.active !== undefined) patch.active = !!body.active;
      patch.updated_at = new Date().toISOString();
      const rows = await sb(`products?id=eq.${id}&${cond}`, { method: "PATCH", body: patch }).catch(() => []);
      if (body.stock !== undefined) {
        const inv = (await sb(`inventory?product_id=eq.${id}&select=*`).catch(() => []))[0];
        const next = Math.max(0, +body.stock || 0);
        if (inv) await sb(`inventory?id=eq.${inv.id}`, { method: "PATCH", body: { available: next } }).catch(() => {});
        else await sb("inventory", { method: "POST", body: { product_id: id, available: next } }).catch(() => {});
        await sb("inventory_history", { method: "POST", body: { product_id: id, seller_id: mine[0] ? mine[0].id : null, change_qty: next - (inv ? inv.available : 0), reason: "stock_edit", created_by: me.id } }).catch(() => {});
      }
      if (Array.isArray(body.image_urls) && body.image_urls.length) {
        if (body.image_urls.length < 3) return json(res, { error: "Seller products need at least 3 photos." }, 400);
        if (body.image_urls.length > 12) return json(res, { error: "Maximum 12 photos allowed per product." }, 400);
        await sb(`product_images?product_id=eq.${id}`, { method: "DELETE" }).catch(() => {});
        for (let i = 0; i < Math.min(12, body.image_urls.length); i++) {
          await sb("product_images", { method: "POST", body: { product_id: id, url: body.image_urls[i], alt_text: body.title || existing.title || "", sort_order: i } }).catch(() => {});
        }
      }
      return json(res, (rows && rows[0]) || { ok: true });
    }
    if (path === "seller/orders" && method === "GET") {
      if (!me) return json(res, []);
      const mine = await sb(`sellers?user_id=eq.${me.id}&select=id`);
      const q = mine[0] ? `seller_id=eq.${mine[0].id}` : "id=eq.null";
      const statusFilter = url.searchParams.get("status");
      const search = (url.searchParams.get("q") || "").toLowerCase();
      let items = await sb(`order_items?${q}&order=created_at.desc&limit=300`).catch(() => []);
      if (statusFilter) items = items.filter((i) => (i.fulfillment_status || i.status) === statusFilter);
      const out = [];
      for (const i of items) {
        const o = (await sb(`orders?id=eq.${i.order_id}&select=order_number,status,created_at,payment_method,total,address_snapshot,user_id`).catch(() => []))[0] || {};
        if (search && !(`${o.order_number || ""} ${i.title_snapshot || ""}`.toLowerCase().includes(search))) continue;
        out.push({
          item_id: i.id, order_id: i.order_id, order_number: o.order_number || "", title: i.title_snapshot || "", qty: i.qty,
          price: i.price_snapshot, gross: inr2((i.price_snapshot || 0) * (i.qty || 0)),
          commission: inr2((i.price_snapshot || 0) * (i.qty || 0) * ((i.fee_pct || 10) / 100)),
          order_status: o.status || "", fulfillment_status: i.fulfillment_status || i.status || "placed",
          status: i.fulfillment_status || i.status || o.status || "",
          tracking_number: i.tracking_number || "", carrier: i.carrier || "",
          payment_method: o.payment_method || "", total: o.total || null,
          address: o.address_snapshot || null, customer_id: o.user_id || null,
          created_at: o.created_at || i.created_at || null,
        });
      }
      return json(res, out);
    }

    const notifySeller = async (sellerId, type, title, bodyText, linkView) => {
      if (!sellerId) return;
      await sb("seller_notifications", { method: "POST", body: { seller_id: sellerId, type, title, body: bodyText || "", link_view: linkView || "seller" } }).catch(() => {});
    };

    if (path === "seller/shipments" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = await sb(`shipments?${s ? `seller_id=eq.${s.id}&` : ""}order=created_at.desc&limit=100`).catch(() => []);
      const out = [];
      for (const sh of rows) {
        const o = (await sb(`orders?id=eq.${sh.order_id}&select=order_number,status,address_snapshot`).catch(() => []))[0] || {};
        out.push({ ...sh, order_number: o.order_number || "", order_status: o.status || "", address: o.address_snapshot || null });
      }
      return json(res, out);
    }
    if (path === "seller/shipments" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      if (!body.order_id) return json(res, { error: "order_id is required." }, 400);
      const cond = s ? `&seller_id=eq.${s.id}` : "";
      const items = await sb(`order_items?order_id=eq.${body.order_id}${cond}&select=id`).catch(() => []);
      if (!items.length) return json(res, { error: "No items from your store in this order." }, 404);
      const sid = s ? s.id : items[0].seller_id;
      const trackingUrl = body.tracking_url || (body.tracking_number ? `https://www.shiprocket.in/shipment-tracking/${encodeURIComponent(body.tracking_number)}` : "");
      const rows = await sb("shipments", { method: "POST", body: { order_id: body.order_id, seller_id: sid, carrier: body.carrier || "Shiprocket", tracking_number: body.tracking_number || "", tracking_url: trackingUrl, method: body.method || "standard", status: body.status || "pending", shipping_cost: inr2(body.shipping_cost || 0), pickup_at: body.pickup_at || null } });
      if (body.tracking_number) {
        await sb(`order_items?order_id=eq.${body.order_id}${cond}`, { method: "PATCH", body: { tracking_number: body.tracking_number, carrier: body.carrier || "Shiprocket", fulfillment_status: "shipped", status: "shipped" } }).catch(() => {});
      }
      await notifySeller(sid, "shipping", "Shipment created", `Tracking ${body.tracking_number || ""} for order ${body.order_id}`, "seller");
      return json(res, rows[0] || { ok: true }, 201);
    }
    if (path.startsWith("seller/shipments/") && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const id = decodeURIComponent(path.split("/")[2]);
      const cond = s ? `&seller_id=eq.${s.id}` : "";
      const patch = {};
      if (body.status) patch.status = body.status;
      if (body.tracking_number !== undefined) patch.tracking_number = body.tracking_number;
      if (body.carrier !== undefined) patch.carrier = body.carrier;
      if (body.tracking_url !== undefined) patch.tracking_url = body.tracking_url;
      if (body.status === "delivered") patch.delivered_at = new Date().toISOString();
      if (body.status === "in_transit" || body.status === "out_for_delivery") patch.shipped_at = patch.shipped_at || new Date().toISOString();
      patch.updated_at = new Date().toISOString();
      const rows = await sb(`shipments?id=eq.${id}${cond}`, { method: "PATCH", body: patch }).catch(() => []);
      return json(res, (rows && rows[0]) || { ok: true });
    }

    if (path === "seller/returns" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = await sb(`returns?${s ? `seller_id=eq.${s.id}&` : ""}order=created_at.desc&limit=100`).catch(() => []);
      const out = [];
      for (const r of rows) {
        const o = (await sb(`orders?id=eq.${r.order_id}&select=order_number,status`).catch(() => []))[0] || {};
        out.push({ ...r, order_number: o.order_number || "" });
      }
      return json(res, out);
    }
    if (path === "seller/returns" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      if (!body.order_id) return json(res, { error: "order_id is required." }, 400);
      const cond = s ? `&seller_id=eq.${s.id}` : "";
      const items = await sb(`order_items?order_id=eq.${body.order_id}${cond}`).catch(() => []);
      if (!items.length) return json(res, { error: "No items from your store in this order." }, 404);
      const ord = (await sb(`orders?id=eq.${body.order_id}&select=user_id`).catch(() => []))[0];
      const rows = await sb("returns", { method: "POST", body: { order_id: body.order_id, order_item_id: body.order_item_id || (items[0] && items[0].id) || null, seller_id: s ? s.id : items[0].seller_id, customer_id: ord ? ord.user_id : null, reason: body.reason || "", evidence_url: body.evidence_url || "", status: "requested", refund_amount: inr2(body.refund_amount || 0) } });
      await notifySeller(s ? s.id : items[0].seller_id, "return", "New return request", body.reason || "", "seller");
      return json(res, rows[0] || { ok: true }, 201);
    }
    if (path.startsWith("seller/returns/") && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const id = decodeURIComponent(path.split("/")[2]);
      const cond = s ? `&seller_id=eq.${s.id}` : "";
      const ret = (await sb(`returns?id=eq.${id}${cond}&select=*`).catch(() => []))[0];
      if (!ret) return json(res, { error: "Return not found." }, 404);
      const patch = {};
      if (body.status) patch.status = body.status;
      if (body.refund_amount !== undefined) patch.refund_amount = inr2(body.refund_amount);
      if (body.seller_note !== undefined) patch.seller_note = body.seller_note;
      if (body.return_tracking !== undefined) patch.return_tracking = body.return_tracking;
      patch.updated_at = new Date().toISOString();
      const rows = await sb(`returns?id=eq.${id}${cond}`, { method: "PATCH", body: patch }).catch(() => []);
      if ((body.status === "received" || body.status === "refunded") && ret.order_item_id) {
        const it = (await sb(`order_items?id=eq.${ret.order_item_id}&select=product_id,qty`).catch(() => []))[0];
        if (it) {
          const inv = (await sb(`inventory?product_id=eq.${it.product_id}&select=*`).catch(() => []))[0];
          if (inv) await sb(`inventory?id=eq.${inv.id}`, { method: "PATCH", body: { available: inv.available + (it.qty || 0) } }).catch(() => {});
          await sb("inventory_history", { method: "POST", body: { product_id: it.product_id, seller_id: s ? s.id : ret.seller_id, change_qty: it.qty || 0, reason: "return_restock", ref: ret.order_id, created_by: me.id } }).catch(() => {});
        }
      }
      if (body.status === "refunded") {
        await sb("refunds", { method: "POST", body: { order_id: ret.order_id, order_item_id: ret.order_item_id, amount: inr2(body.refund_amount || ret.refund_amount || 0), status: "processed", reason: ret.reason || "return_refund" } }).catch(() => {});
      }
      return json(res, (rows && rows[0]) || { ok: true });
    }

    if (path === "seller/wallet" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const sid = s ? s.id : null;
      const items = await sb(`order_items?${sid ? `seller_id=eq.${sid}&` : ""}select=*,product:products(title)&order=created_at.desc&limit=300`).catch(() => []);
      const orderIds = [...new Set(items.map((i) => i.order_id).filter(Boolean))];
      const om = {};
      for (let i = 0; i < orderIds.length; i += 50) {
        const ords = await sb(`orders?id=in.(${orderIds.slice(i, i + 50).join(",")})&select=id,status,shipping,created_at`).catch(() => []);
        ords.forEach((o) => { om[o.id] = o; });
      }
      let gross = 0, commission = 0, refunds = 0;
      const txns = items.map((i) => {
        const g = inr2((i.price_snapshot || 0) * (i.qty || 0));
        const c = inr2(g * ((i.fee_pct || 10) / 100));
        gross += g; commission += c;
        return { id: i.id, order_id: i.order_id, title: i.title_snapshot || (i.product && i.product.title) || "", qty: i.qty, gross: g, commission: c, earning: inr2(g - c), status: (om[i.order_id] || {}).status || i.fulfillment_status || "", created_at: i.created_at };
      });
      const rets = sid ? await sb(`returns?seller_id=eq.${sid}&status=eq.refunded&select=refund_amount`).catch(() => []) : [];
      refunds = inr2(rets.reduce((a, r) => a + Number(r.refund_amount || 0), 0));
      const payouts = sid ? await sb(`seller_payouts?seller_id=eq.${sid}&order=created_at.desc`).catch(() => []) : [];
      const withdrawn = inr2(payouts.filter((p) => p.status === "paid").reduce((a, p) => a + Number(p.amount || 0), 0));
      const pendingReq = inr2(payouts.filter((p) => p.status === "requested").reduce((a, p) => a + Number(p.amount || 0), 0));
      const netSales = inr2(gross - refunds);
      const totalEarnings = inr2(netSales - commission);
      return json(res, { grossSales: inr2(gross), netSales, totalCommission: inr2(commission), refundAmount: refunds, withdrawn, totalEarnings, availableBalance: inr2(Math.max(0, totalEarnings - withdrawn - pendingReq)), pendingBalance: pendingReq, transactions: txns, payouts, seller: s });
    }

    if (path === "seller/coupons" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = await sb(`coupons?order=created_at.desc&limit=100`).catch(() => []);
      // seller coupons are marked via code prefix SELLER- or stored note; show all marketplace coupons with usage
      return json(res, rows.map((c) => ({ ...c, used: c.used || 0 })));
    }
    if (path === "seller/coupons" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      if (!code) return json(res, { error: "Coupon code is required." }, 400);
      const offer = {};
      if (body.offer_type === "pct") offer.pct = Number(body.pct) || 0; else offer.value = Number(body.value) || 0;
      const rows = await sb("coupons", { method: "POST", body: { code, offer_type: body.offer_type === "pct" ? "pct" : "value", ...offer, min_spend: Number(body.min_spend) || 0, max_uses: body.max_uses ? Number(body.max_uses) : null, per_user_limit: body.per_user_limit ? Number(body.per_user_limit) : 1, active: body.active !== undefined ? !!body.active : true, expires_at: body.expires_at || null } }).catch((e) => { throw e; });
      return json(res, rows[0] || { ok: true }, 201);
    }
    if (path.startsWith("seller/coupons/") && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const id = decodeURIComponent(path.split("/")[2]);
      const patch = {};
      if (body.active !== undefined) patch.active = !!body.active;
      if (body.max_uses !== undefined) patch.max_uses = body.max_uses ? Number(body.max_uses) : null;
      if (body.expires_at !== undefined) patch.expires_at = body.expires_at || null;
      const rows = await sb(`coupons?id=eq.${id}`, { method: "PATCH", body: patch }).catch(() => []);
      return json(res, (rows && rows[0]) || { ok: true });
    }

    if (path === "seller/customers" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const items = await sb(`order_items?${s ? `seller_id=eq.${s.id}&` : ""}select=order_id&limit=500`).catch(() => []);
      const oids = [...new Set(items.map((i) => i.order_id).filter(Boolean))];
      const custMap = {};
      for (let i = 0; i < oids.length; i += 50) {
        const ords = await sb(`orders?id=in.(${oids.slice(i, i + 50).join(",")})&select=id,user_id,address_snapshot,created_at,total`).catch(() => []);
        for (const o of ords) {
          if (!o.user_id) continue;
          const a = o.address_snapshot || {};
          if (!custMap[o.user_id]) custMap[o.user_id] = { user_id: o.user_id, name: a.recipient || "", phone: a.phone || "", city: a.city || "", state: a.state || "", pin: a.postal_code || a.pin || "", orders: 0, spent: 0, last_order_at: o.created_at };
          custMap[o.user_id].orders++; custMap[o.user_id].spent = inr2(custMap[o.user_id].spent + Number(o.total || 0));
          if (new Date(o.created_at) > new Date(custMap[o.user_id].last_order_at)) custMap[o.user_id].last_order_at = o.created_at;
        }
      }
      return json(res, Object.values(custMap).sort((x, y) => y.spent - x.spent));
    }

    if (path === "seller/reviews" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const prods = s ? await sb(`products?seller_id=eq.${s.id}&select=id`).catch(() => []) : await sb(`products?select=id&limit=200`).catch(() => []);
      const pids = prods.map((p) => p.id);
      if (!pids.length) return json(res, []);
      const rows = await sb(`reviews?product_id=in.(${pids.join(",")})&order=created_at.desc&limit=200`).catch(() => []);
      const withTitle = [];
      for (const r of rows) {
        const p = (await sb(`products?id=eq.${r.product_id}&select=title`).catch(() => []))[0] || {};
        withTitle.push({ ...r, product_title: p.title || "" });
      }
      return json(res, withTitle);
    }
    if (path.startsWith("seller/reviews/") && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const id = decodeURIComponent(path.split("/")[2]);
      const rev = (await sb(`reviews?id=eq.${id}&select=*,product:products(seller_id)`).catch(() => []))[0];
      const ownerSeller = rev && rev.product && rev.product.seller_id;
      if (!rev || (s && ownerSeller !== s.id)) return json(res, { error: "Review not found for your store." }, 404);
      const rows = await sb(`reviews?id=eq.${id}`, { method: "PATCH", body: { seller_reply: String(body.reply || "").slice(0, 1000), seller_replied_at: new Date().toISOString() } }).catch(() => []);
      return json(res, (rows && rows[0]) || { ok: true });
    }

    if (path === "seller/reports" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const sid = s ? s.id : null;
      const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get("days") || "30", 10)));
      const from = new Date(Date.now() - days * 864e5).toISOString();
      const items = await sb(`order_items?${sid ? `seller_id=eq.${sid}&` : ""}created_at=gte.${from}&select=*,product:products(title)&order=created_at.asc&limit=500`).catch(() => []);
      const byDay = {}; const byProduct = {};
      for (const i of items) {
        const g = inr2((i.price_snapshot || 0) * (i.qty || 0));
        const day = (i.created_at || "").slice(0, 10);
        if (day) { byDay[day] = byDay[day] || { date: day, revenue: 0, orders: 0, qty: 0 }; byDay[day].revenue = inr2(byDay[day].revenue + g); byDay[day].orders++; byDay[day].qty += i.qty || 0; }
        const t = i.title_snapshot || (i.product && i.product.title) || "Product";
        byProduct[t] = byProduct[t] || { title: t, qty: 0, revenue: 0 };
        byProduct[t].qty += i.qty || 0; byProduct[t].revenue = inr2(byProduct[t].revenue + g);
      }
      const daily = Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date));
      const csvRows = [["date", "revenue", "orders", "qty"], ...daily.map((d) => [d.date, d.revenue, d.orders, d.qty])];
      return json(res, { days, daily, products: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue), csv: csvRows.map((r) => r.join(",")).join("\n") });
    }

    if (path === "seller/notifications" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = s ? await sb(`seller_notifications?seller_id=eq.${s.id}&order=created_at.desc&limit=50`).catch(() => []) : [];
      return json(res, { notifications: rows, unread: rows.filter((n) => !n.is_read).length });
    }
    if (path === "seller/notifications/read" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      if (body.id) await sb(`seller_notifications?id=eq.${body.id}&seller_id=eq.${s.id}`, { method: "PATCH", body: { is_read: true } }).catch(() => {});
      else await sb(`seller_notifications?seller_id=eq.${s.id}&is_read=eq.false`, { method: "PATCH", body: { is_read: true } }).catch(() => {});
      return json(res, { ok: true });
    }

    if (path === "seller/staff" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = s ? await sb(`seller_staff?seller_id=eq.${s.id}&order=created_at.desc`).catch(() => []) : [];
      return json(res, rows);
    }
    if (path === "seller/staff" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      if (!body.email) return json(res, { error: "Staff email is required." }, 400);
      const roles = ["owner","manager","product_manager","order_manager","inventory_manager","finance_viewer","support","staff"];
      const rows = await sb("seller_staff", { method: "POST", body: { seller_id: s.id, name: body.name || "", email: String(body.email).toLowerCase(), phone: body.phone || "", role: roles.includes(body.role) ? body.role : "staff", permissions: body.permissions || {}, active: body.active !== undefined ? !!body.active : true } });
      return json(res, rows[0] || { ok: true }, 201);
    }
    if (path.startsWith("seller/staff/") && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const id = decodeURIComponent(path.split("/")[2]);
      const patch = {};
      if (body.active !== undefined) patch.active = !!body.active;
      if (body.role) patch.role = body.role;
      if (body.name !== undefined) patch.name = body.name;
      if (body.permissions !== undefined) patch.permissions = body.permissions;
      const rows = await sb(`seller_staff?id=eq.${id}&seller_id=eq.${s.id}`, { method: "PATCH", body: patch }).catch(() => []);
      return json(res, (rows && rows[0]) || { ok: true });
    }

    if (path === "seller/tickets" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = s ? await sb(`support_tickets?seller_id=eq.${s.id}&order=updated_at.desc&limit=50`).catch(() => []) : await sb(`support_tickets?order=updated_at.desc&limit=50`).catch(() => []);
      return json(res, rows);
    }
    if (path === "seller/tickets" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      if (!String(body.subject || "").trim()) return json(res, { error: "Subject is required." }, 400);
      const rows = await sb("support_tickets", { method: "POST", body: { seller_id: s.id, created_by: me.id, subject: String(body.subject).trim(), category: body.category || "general", priority: ["low","normal","high"].includes(body.priority) ? body.priority : "normal", last_message: "", attachment_url: body.attachment_url || "" } });
      const t = rows[0];
      if (t && body.body) await sb("support_ticket_replies", { method: "POST", body: { ticket_id: t.id, sender_role: "seller", sender_id: me.id, body: String(body.body), attachment_url: body.attachment_url || "" } }).catch(() => {});
      return json(res, t || { ok: true }, 201);
    }
    if (path.startsWith("seller/tickets/") && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const id = decodeURIComponent(path.split("/")[2]);
      const t = (await sb(`support_tickets?id=eq.${id}&seller_id=eq.${s.id}&select=id`).catch(() => []))[0];
      if (!t) return json(res, { error: "Ticket not found." }, 404);
      if (!String(body.body || "").trim() && !body.status) return json(res, { error: "Message is required." }, 400);
      if (body.status) await sb(`support_tickets?id=eq.${id}`, { method: "PATCH", body: { status: body.status, updated_at: new Date().toISOString() } }).catch(() => {});
      if (String(body.body || "").trim()) {
        await sb("support_ticket_replies", { method: "POST", body: { ticket_id: id, sender_role: "seller", sender_id: me.id, body: String(body.body), attachment_url: body.attachment_url || "" } }).catch(() => {});
        await sb(`support_tickets?id=eq.${id}`, { method: "PATCH", body: { updated_at: new Date().toISOString() } }).catch(() => {});
      }
      const replies = await sb(`support_ticket_replies?ticket_id=eq.${id}&order=created_at.asc`).catch(() => []);
      return json(res, { ok: true, replies });
    }
    if (path === "seller/documents" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const rows = s ? await sb(`seller_documents?seller_id=eq.${s.id}&order=created_at.desc`).catch(() => []) : [];
      return json(res, rows);
    }
    if (path === "seller/documents" && method === "POST") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s) return json(res, { error: "Seller account required." }, 403);
      if (!body.url) return json(res, { error: "Document URL is required (upload the file first)." }, 400);
      const rows = await sb("seller_documents", { method: "POST", body: { seller_id: s.id, kind: body.kind || "kyc", url: body.url, file_name: body.file_name || "", status: "submitted" } });
      await sb(`sellers?id=eq.${s.id}`, { method: "PATCH", body: { kyc_document_url: body.url, kyc_status: "submitted", updated_at: new Date().toISOString() } }).catch(() => {});
      return json(res, rows[0] || { ok: true }, 201);
    }

    if (path === "seller/security" && method === "GET") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      return json(res, { user: { id: me.id, email: me.email, role: me.role }, note: "Session is managed by Supabase Auth. Use password reset email for changes; 2FA can be enabled in Supabase Auth settings." });
    }
    if (path === "seller/security/password" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      if (!body.new_password || String(body.new_password).length < 6) return json(res, { error: "New password must be at least 6 characters." }, 400);
      const tok = (req.headers.authorization || "").replace("Bearer ", "").trim();
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { method: "PUT", headers: { apikey: ANON, authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify({ password: body.new_password }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json(res, { error: j.msg || j.message || "Password change failed." }, 400);
      return json(res, { ok: true, message: "Password changed." });
    }

    if (path === "seller/invoice" && method === "GET") {
      const s = await sellerGuard(res); if (s === null && !me) return; if (!s && me.role !== "admin") return;
      const oid = url.searchParams.get("order_id");
      if (!oid) return json(res, { error: "order_id is required." }, 400);
      const cond = s ? `&seller_id=eq.${s.id}` : "";
      const items = await sb(`order_items?order_id=eq.${oid}${cond}`).catch(() => []);
      if (!items.length) return json(res, { error: "No items from your store in this order." }, 404);
      const ord = (await sb(`orders?id=eq.${oid}&select=*`).catch(() => []))[0];
      const sellerRow = s || (await sb(`sellers?id=eq.${items[0].seller_id}&select=*`).catch(() => []))[0] || {};
      return json(res, { invoice: { order: ord, items, seller: sellerRow, generated_at: new Date().toISOString() } });
    }
    if (path === "images/upload" && method === "POST") {
      if (!me) return json(res, { error: "Sign in required." }, 401);
      if (!me.role || (me.role !== "admin" && me.role !== "seller")) {
        // sellers table check below covers approved sellers; plain customers cannot upload
        const mine = await sb(`sellers?user_id=eq.${me.id}&select=id`).catch(() => []);
        if (!mine[0]) return json(res, { error: "Only approved sellers or admin can upload product photos." }, 403);
      }
      if (!body.data_base64 || !body.filename) return json(res, { error: "Photo file is required." }, 400);
      const ext = (String(body.filename).split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      if (!["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return json(res, { error: "Only JPG, PNG, WebP or GIF photos are allowed." }, 400);
      const key = `${me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const buf = Buffer.from(String(body.data_base64).replace(/^data:[^,]+,/, ""), "base64");
      if (buf.length > 5 * 1024 * 1024) return json(res, { error: "Photo is too large (max 5 MB)." }, 400);
      const r = await fetch(`${SUPABASE_URL}/storage/v1/object/product-images/${key}`, {
        method: "POST",
        headers: { apikey: SERVICE, authorization: `Bearer ${SERVICE}`, "content-type": "image/" + (ext === "jpg" ? "jpeg" : ext), "x-upsert": "true" },
        body: buf,
      });
      const tj = await r.text().catch(() => "");
      if (!r.ok) return json(res, { error: "Photo storage failed: " + tj.slice(0, 200) }, 502);
      const url = `${SUPABASE_URL}/storage/v1/object/public/product-images/${key}`;
      return json(res, { ok: true, url, path: key });
    }
    const isAdminUser = me && me.role === "admin";
    if (path.startsWith("admin/") && path !== "admin/stats") {
      if (!isAdminUser) return json(res, { error: "Admin access required." }, 403);
      const sub = path.slice("admin/".length);
      const audit = async (action, entity, entity_id, meta) => { await sb("audit_logs", { method: "POST", body: { actor_id: me.id, action, entity_type: entity, entity_id: String(entity_id || ""), meta: meta || {} } }).catch(() => {}); };
      if (sub === "applications" && method === "GET") return json(res, await sb("seller_applications?order=created_at.desc"));
      if (sub === "applications/approve" && method === "POST") {
        const app = (await sb(`seller_applications?id=eq.${body.id}`))[0];
        if (!app) return json(res, { error: "Application not found." }, 404);
        await sb(`seller_applications?id=eq.${app.id}`, { method: "PATCH", body: { status: "approved", reviewed_by: me.id } });
        const existing = await sb(`sellers?user_id=eq.${app.applicant_id}&select=id`);
        if (!existing[0]) await sb("sellers", { method: "POST", body: { user_id: app.applicant_id, store_name: app.store_name, slug: app.slug, description: "", status: "approved", commission_pct: 10 } });
        await sb("user_roles", { method: "POST", body: { user_id: app.applicant_id, role: "seller" } }).catch(() => {});
        await audit("seller_approved", "seller_applications", app.id, {});
        return json(res, { ok: true });
      }
      if (sub === "applications/reject" && method === "POST") {
        await sb(`seller_applications?id=eq.${body.id}`, { method: "PATCH", body: { status: "rejected", reviewed_by: me.id } });
        await audit("seller_rejected", "seller_applications", body.id, {});
        return json(res, { ok: true });
      }
      if (sub === "orders" && method === "GET") {
        const rows = await sb("orders?order=created_at.desc");
        for (const o of rows) o.items = await sb(`order_items?order_id=eq.${o.id}`).catch(() => []);
        return json(res, rows);
      }
      if (sub === "orders/status" && method === "POST") {
        await sb(`orders?id=eq.${body.order_id}`, { method: "PATCH", body: { status: body.status } });
        await audit("order_status_changed", "orders", body.order_id, { status: body.status, reason: body.reason || "" });
        return json(res, { ok: true, status: body.status });
      }
      if (sub === "payments" && method === "GET") return json(res, await sb("payments?order=created_at.desc").catch(() => []));
      if (sub === "audit" && method === "GET") return json(res, await sb("audit_logs?order=created_at.desc&limit=100").catch(() => []));
      if (sub === "sellers" && method === "GET") {
        const rows = await sb("sellers?order=created_at.desc&limit=100").catch(() => []);
        const out = [];
        for (const s of rows) {
          const prods = await sb(`products?seller_id=eq.${s.id}&select=id`).catch(() => []);
          const items = await sb(`order_items?seller_id=eq.${s.id}&select=price_snapshot,qty`).catch(() => []);
          const revenue = Math.round(items.reduce((a,i)=>a+(Number(i.price_snapshot||0)*(i.qty||0)),0)*100)/100;
          const docs = await sb(`seller_documents?seller_id=eq.${s.id}&order=created_at.desc&limit=5`).catch(() => []);
          out.push({ ...s, bank_account_number: s.bank_account_number ? "••••"+String(s.bank_account_number).slice(-4) : "", bank_account_number_masked: true, product_count: prods.length, revenue, documents: docs });
        }
        return json(res, out);
      }
      if (sub === "sellers/suspend" && method === "POST") {
        const sid = body.id; if (!sid) return json(res, { error: "Seller id is required." }, 400);
        await sb(`sellers?id=eq.${sid}`, { method: "PATCH", body: { status: "suspended", updated_at: new Date().toISOString() } });
        await sb("seller_notifications", { method: "POST", body: { seller_id: sid, type: "account", title: "Store suspended", body: body.reason || "Your store has been suspended by admin.", link_view: "seller" } }).catch(() => {});
        await audit("seller_suspended", "sellers", sid, { reason: body.reason || "" });
        return json(res, { ok: true });
      }
      if (sub === "sellers/activate" && method === "POST") {
        const sid = body.id; if (!sid) return json(res, { error: "Seller id is required." }, 400);
        await sb(`sellers?id=eq.${sid}`, { method: "PATCH", body: { status: "approved", updated_at: new Date().toISOString() } });
        await sb("seller_notifications", { method: "POST", body: { seller_id: sid, type: "account", title: "Store activated", body: "Your store is active again.", link_view: "seller" } }).catch(() => {});
        await audit("seller_activated", "sellers", sid, {});
        return json(res, { ok: true });
      }
      if (sub === "sellers/commission" && method === "POST") {
        const sid = body.id; const pct = Number(body.commission_pct);
        if (!sid || isNaN(pct) || pct < 0 || pct > 50) return json(res, { error: "Commission must be 0-50%." }, 400);
        await sb(`sellers?id=eq.${sid}`, { method: "PATCH", body: { commission_pct: pct, updated_at: new Date().toISOString() } });
        await audit("seller_commission_changed", "sellers", sid, { commission_pct: pct });
        return json(res, { ok: true, commission_pct: pct });
      }
      if (sub === "sellers/kyc" && method === "POST") {
        const sid = body.id; const st = body.status;
        if (!sid || !["submitted","verified","rejected"].includes(st)) return json(res, { error: "Valid status is verified/rejected." }, 400);
        const patch = { kyc_status: st, rejection_reason: st === "rejected" ? (body.reason || "") : null, updated_at: new Date().toISOString() };
        await sb(`sellers?id=eq.${sid}`, { method: "PATCH", body: patch });
        await sb("seller_notifications", { method: "POST", body: { seller_id: sid, type: "kyc", title: st === "verified" ? "KYC verified" : "KYC rejected", body: body.reason || "", link_view: "seller" } }).catch(() => {});
        await audit("seller_kyc_"+st, "sellers", sid, { reason: body.reason || "" });
        return json(res, { ok: true });
      }
      if (sub === "sellers/bank-verify" && method === "POST") {
        const sid = body.id; if (!sid) return json(res, { error: "Seller id is required." }, 400);
        await sb(`sellers?id=eq.${sid}`, { method: "PATCH", body: { bank_verified: true, kyc_status: "verified", updated_at: new Date().toISOString() } });
        await audit("seller_bank_verified", "sellers", sid, {});
        return json(res, { ok: true });
      }
      if (sub === "documents/review" && method === "POST") {
        const did = body.id; const st = body.status;
        if (!did || !["verified","rejected"].includes(st)) return json(res, { error: "Valid status is verified/rejected." }, 400);
        const doc = (await sb(`seller_documents?id=eq.${did}&select=*`).catch(() => []))[0];
        if (!doc) return json(res, { error: "Document not found." }, 404);
        await sb(`seller_documents?id=eq.${did}`, { method: "PATCH", body: { status: st, reviewed_by: me.id } });
        if (st === "verified") await sb(`sellers?id=eq.${doc.seller_id}`, { method: "PATCH", body: { kyc_status: "verified", kyc_document_url: doc.url, updated_at: new Date().toISOString() } }).catch(() => {});
        await audit("document_"+st, "seller_documents", did, {});
        return json(res, { ok: true });
      }
      if (sub === "products" && method === "GET") {
        const rows = await sb("products?order=created_at.desc&limit=100").catch(() => []);
        const out = [];
        for (const p of rows) {
          const s = p.seller_id ? (await sb(`sellers?id=eq.${p.seller_id}&select=store_name`).catch(() => []))[0] : null;
          out.push({ ...p, seller_name: s ? s.store_name : "BRO SHOP (platform)" });
        }
        return json(res, out);
      }
      if (sub === "products/review" && method === "POST") {
        const pid = body.id; const action = body.action;
        if (!pid || !["approve","reject","unpublish"].includes(action)) return json(res, { error: "Action must be approve/reject/unpublish." }, 400);
        const prod = (await sb(`products?id=eq.${pid}&select=*`).catch(() => []))[0];
        if (!prod) return json(res, { error: "Product not found." }, 404);
        if (action === "approve") await sb(`products?id=eq.${pid}`, { method: "PATCH", body: { status: "published", active: true, updated_at: new Date().toISOString() } });
        else if (action === "reject") await sb(`products?id=eq.${pid}`, { method: "PATCH", body: { status: "draft", active: false, updated_at: new Date().toISOString() } });
        else await sb(`products?id=eq.${pid}`, { method: "PATCH", body: { status: "draft", updated_at: new Date().toISOString() } });
        if (prod.seller_id) await sb("seller_notifications", { method: "POST", body: { seller_id: prod.seller_id, type: "product", title: "Product "+action+"d", body: (prod.title||"") + (body.reason ? " — "+body.reason : ""), link_view: "seller" } }).catch(() => {});
        await audit("product_"+action, "products", pid, { reason: body.reason || "" });
        return json(res, { ok: true });
      }
      if (sub === "payouts" && method === "GET") return json(res, await sb("seller_payouts?order=created_at.desc&limit=100").catch(() => []));
      if (sub.startsWith("payouts/") && method === "POST") {
        const action = sub.split("/")[1]; const pid = body.id;
        if (!pid || !["approve","paid","reject"].includes(action)) return json(res, { error: "Action must be approve/paid/reject." }, 400);
        const pay = (await sb(`seller_payouts?id=eq.${pid}&select=*`).catch(() => []))[0];
        if (!pay) return json(res, { error: "Payout not found." }, 404);
        if (pay.status === "paid" && action !== "paid") return json(res, { error: "Payout already paid — cannot change." }, 400);
        if (action === "paid" && pay.status !== "approved" && pay.status !== "requested") return json(res, { error: "Payout must be approved before marking paid." }, 400);
        const patch = { status: action, reviewed_by: me.id, updated_at: new Date().toISOString() };
        if (body.note !== undefined) patch.note = body.note || pay.note;
        await sb(`seller_payouts?id=eq.${pid}`, { method: "PATCH", body: patch });
        await sb("seller_notifications", { method: "POST", body: { seller_id: pay.seller_id, type: "payout", title: "Payout "+action, body: "₹"+pay.amount+" — "+(body.note || action), link_view: "seller" } }).catch(() => {});
        await audit("payout_"+action, "seller_payouts", pid, { amount: pay.amount });
        return json(res, { ok: true, status: action });
      }
      if (sub === "returns" && method === "GET") return json(res, await sb("returns?order=created_at.desc&limit=100").catch(() => []));
      if (sub === "returns/action" && method === "POST") {
        const rid = body.id; const action = body.action;
        if (!rid || !["approve_refund","reject","escalate_resolve"].includes(action)) return json(res, { error: "Invalid return action." }, 400);
        const ret = (await sb(`returns?id=eq.${rid}&select=*`).catch(() => []))[0];
        if (!ret) return json(res, { error: "Return not found." }, 404);
        const status = action === "approve_refund" ? "refunded" : action === "reject" ? "rejected" : "received";
        const patch = { status, updated_at: new Date().toISOString() };
        if (body.admin_note !== undefined) patch.admin_note = body.admin_note;
        if (body.refund_amount !== undefined) patch.refund_amount = Math.round(Number(body.refund_amount)*100)/100;
        await sb(`returns?id=eq.${rid}`, { method: "PATCH", body: patch });
        if (status === "refunded") {
          if (ret.order_item_id) {
            const it = (await sb(`order_items?id=eq.${ret.order_item_id}&select=product_id,qty`).catch(() => []))[0];
            if (it) {
              const allHist = await sb(`inventory_history?product_id=eq.${it.product_id}&ref=eq.${ret.order_id}&reason=eq.return_restock&select=id`).catch(() => []);
              if (!allHist.length) {
                const inv = (await sb(`inventory?product_id=eq.${it.product_id}&select=*`).catch(() => []))[0];
                if (inv) await sb(`inventory?id=eq.${inv.id}`, { method: "PATCH", body: { available: inv.available + (it.qty||0) } }).catch(() => {});
                await sb("inventory_history", { method: "POST", body: { product_id: it.product_id, seller_id: ret.seller_id, change_qty: it.qty||0, reason: "return_restock", ref: ret.order_id, created_by: me.id } }).catch(() => {});
              }
            }
          }
          await sb("refunds", { method: "POST", body: { order_id: ret.order_id, order_item_id: ret.order_item_id, amount: Math.round(Number(patch.refund_amount ?? ret.refund_amount ?? 0)*100)/100, status: "processed", reason: ret.reason || "return_refund" } }).catch(() => {});
        }
        await sb("seller_notifications", { method: "POST", body: { seller_id: ret.seller_id, type: "return", title: "Return dispute update", body: status + (body.admin_note ? " — "+body.admin_note : ""), link_view: "seller" } }).catch(() => {});
        await audit("return_"+action, "returns", rid, { admin_note: body.admin_note || "" });
        return json(res, { ok: true, status });
      }
      if (sub === "tickets" && method === "GET") return json(res, await sb("support_tickets?order=updated_at.desc&limit=50").catch(() => []));
      if (sub.startsWith("tickets/") && method === "POST") {
        const tid = sub.split("/")[1];
        const t = (await sb(`support_tickets?id=eq.${tid}&select=*`).catch(() => []))[0];
        if (!t) return json(res, { error: "Ticket not found." }, 404);
        if (body.status) await sb(`support_tickets?id=eq.${tid}`, { method: "PATCH", body: { status: body.status, updated_at: new Date().toISOString() } }).catch(() => {});
        if (String(body.body || "").trim()) await sb("support_ticket_replies", { method: "POST", body: { ticket_id: tid, sender_role: "admin", sender_id: me.id, body: String(body.body) } }).catch(() => {});
        await sb(`support_tickets?id=eq.${tid}`, { method: "PATCH", body: { updated_at: new Date().toISOString() } }).catch(() => {});
        if (t.seller_id) await sb("seller_notifications", { method: "POST", body: { seller_id: t.seller_id, type: "support", title: "Support reply", body: (t.subject||"")+(body.body ? ": "+String(body.body).slice(0,120) : ""), link_view: "seller" } }).catch(() => {});
        await audit("ticket_replied", "support_tickets", tid, { status: body.status || "" });
        const replies = await sb(`support_ticket_replies?ticket_id=eq.${tid}&order=created_at.asc`).catch(() => []);
        return json(res, { ok: true, replies });
      }
      if (sub === "announce" && method === "POST") {
        if (!String(body.title || "").trim()) return json(res, { error: "Announcement title is required." }, 400);
        const sellers = await sb("sellers?select=id&limit=500").catch(() => []);
        let sent = 0;
        for (const s of sellers) {
          await sb("seller_notifications", { method: "POST", body: { seller_id: s.id, type: "announcement", title: String(body.title), body: String(body.body || ""), link_view: "seller" } }).catch(() => {});
          sent++;
        }
        await audit("announcement_sent", "seller_notifications", "", { title: body.title, sent });
        return json(res, { ok: true, sent });
      }
      if (sub === "settings" && method === "POST") {
        const map = { free_shipping_above: body.free_shipping_above, shipping_fee: body.shipping_fee, cod_max: body.cod_max, seller_commission_pct: body.seller_commission_pct };
        for (const [k, v] of Object.entries(map)) { if (v !== undefined && v !== "" && v !== null) await sb("site_settings", { method: "POST", prefer: "resolution=merge-duplicates", body: { key: k, value: String(v) } }).catch(() => {}); }
        await audit("settings_updated", "site_settings", "", {});
        return json(res, { ok: true });
      }
    }

    return json(res, { error: "Endpoint not implemented in this deployment: " + path }, 404);
  } catch (e) {
    return json(res, { error: (e && e.message) || "Server error" }, 500);
  }
}
