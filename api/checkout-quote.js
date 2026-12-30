import { json, sb, getUser, getBody, inr } from "./_bro.js";

export default async function handler(req, res) {
  try {
    const me = await getUser(req);
    if (!me) return json(res, { error: "Sign in required." }, 401);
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
    if (body.coupon) {
      const c = (await sb(`coupons?code=eq.${encodeURIComponent(String(body.coupon).toUpperCase())}&active=eq.true`))[0];
      if (c && subtotal >= (Number(c.min_spend) || 0)) discount = inr(c.offer_type === "pct" ? subtotal * (Number(c.pct) / 100) : Number(c.value));
    }
    const shipping = subtotal - discount >= 499 ? 0 : 49;
    const total = inr(subtotal - discount + shipping);
    const pin = body.pin || "";
    const cod_ok = total <= 50000 && /^[1-9][0-9]{5}$/.test(pin);
    return json(res, { items, subtotal, discount, shipping, total, cod_eligible: cod_ok, payment_method: body.payment_method || "cod" });
  } catch (e) { return json(res, { error: (e && e.message) || "Server error" }, 500); }
}
