async function vMain(){
  const loggedIn=!!state.user;
  $("#app").innerHTML=`
  <section class="hero"><h1>BRO SHOP</h1><p><b>Discover more. Shop better.</b> India's friendly multi-seller marketplace — fashion, electronics, home, beauty, footwear, grocery and more, all in INR (₹) with GST included.</p>
  <div class="row" style="position:relative;z-index:1;margin-top:14px;flex-wrap:wrap">
    ${loggedIn
      ?`<button class="cta" onclick="go('home')">Go to shop →</button><button class="cta light" onclick="go('account')">My account (${esc(state.user.name||state.user.email||"")})</button>`
      :`<button class="cta" onclick="go('auth')">Sign up / Log in</button><button class="cta light" onclick="go('home')">Start shopping</button>`}
    <button class="cta" style="background:#16a34a" onclick="go('seller-apply')">Sell on BRO SHOP</button>
  </div></section>

  <div class="secthead"><h2>About BRO SHOP</h2></div>
  <div class="panel" style="line-height:1.6">
    <p><b>BRO SHOP</b> is a free multi-seller e-commerce marketplace for India. Customers can shop from BRO SHOP's own range and trusted independent sellers, pay online or with <b>Cash on Delivery (COD)</b>, track orders live, chat with sellers, return items within 7 days (per seller policy) and get support in-app.</p>
    <p>Sellers can open a free store, upload products with photos (minimum 3, maximum 12 per product — direct upload from phone/computer, no links needed), manage inventory, orders, shipments, returns, payouts and promotions from the Seller Panel.</p>
    <p>Website: <b>broshop-ebowepa734-5813.vercel.app</b> · Public site: <b>broshopdotstore.wordpress.com</b> · Currency: INR (₹)</p>
  </div>

  <div class="secthead"><h2>Quick actions</h2></div>
  <div class="panel" style="padding:4px 16px">
    ${loggedIn
      ?`<button class="menurow" onclick="go('home')"><span>🛍️</span><div>Go to main shop<small>Products, categories, flash deals & more</small></div><b>→</b></button>
        <button class="menurow" onclick="go('account')"><span>👤</span><div>My account<small>Profile, orders, addresses & settings</small></div><b>→</b></button>
        <button class="menurow" onclick="logout()"><span>🚪</span><div>Log out<small>Sign out from this device</small></div><b>→</b></button>`
      :`<button class="menurow" onclick="go('auth')"><span>📝</span><div>Sign up — create free account<small>Name, email, phone & password — no email verification wait</small></div><b>→</b></button>
        <button class="menurow" onclick="go('auth')"><span>🔐</span><div>Log in<small>Existing BRO SHOP account</small></div><b>→</b></button>
        <button class="menurow" onclick="go('home')"><span>🏠</span><div>Visit the main shop<small>Browse without an account — sign in only at checkout</small></div><b>→</b></button>`}
    <button class="menurow" onclick="go('seller-apply')"><span>🏪</span><div>Sell on BRO SHOP<small>Open your own store free — seller panel, payouts & support included</small></div><b>→</b></button>
    <button class="menurow" onclick="go('coupons')"><span>🎟️</span><div>Coupons & offers<small>Real active coupons for checkout</small></div><b>→</b></button>
    <button class="menurow" onclick="go('page','about')"><span>ℹ️</span><div>About, help & policies<small>Shipping, returns, privacy, terms & contact</small></div><b>→</b></button>
  </div>

  <div class="secthead"><h2>How it works</h2></div>
  <div class="panel" style="line-height:1.6">
    <h3>🛒 For buyers</h3>
    <p>1) Sign up free → 2) Browse categories or search → 3) Add to bag → 4) Checkout with a coupon if you have one → 5) Pay online or COD → 6) Track delivery, chat with the seller, return within 7 days if needed.</p>
    <h3>🏪 For sellers</h3>
    <p>1) Apply to sell → 2) Wait for admin approval → 3) Upload products (3–12 photos each) → 4) Receive orders → 5) Ship with tracking → 6) Get payouts above ₹500.</p>
    <p style="color:var(--muted)">Free shipping over ₹499 (₹49 below). COD available on eligible orders up to ₹50,000.</p>
  </div>

  <div class="secthead"><h2>🛍️ Products</h2><button onclick="go('shop')">View all →</button></div>
  <div id="mainProds" class="rail"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>

  <div class="secthead"><h2>📊 Dashboard</h2></div>
  <div class="panel" style="padding:4px 16px">
    ${loggedIn
      ?`<button class="menurow" onclick="go('account')"><span>👤</span><div>My dashboard<small>My account, orders, addresses & wishlist</small></div><b>→</b></button>
        <button class="menurow" onclick="go('orders')"><span>📦</span><div>Track my orders<small>Live order status & delivery</small></div><b>→</b></button>
        <button class="menurow" onclick="go('cart')"><span>🛍️</span><div>My bag<small>Cart items & checkout</small></div><b>→</b></button>
        <button class="menurow" onclick="go('seller')"><span>🏪</span><div>Seller panel<small>Store, products, orders, earnings & payouts</small></div><b>→</b></button>`
      :`<button class="menurow" onclick="go('auth')"><span>🔐</span><div>Sign in to see your dashboard<small>Orders, wishlist, addresses & seller panel — one login</small></div><b>→</b></button>
        <button class="menurow" onclick="go('shop')"><span>🛍️</span><div>Browse products<small>No account needed to look around</small></div><b>→</b></button>`}
  </div>

  <div class="secthead"><h2>🏪 Seller Panel</h2></div>
  <div class="panel" style="line-height:1.6">
    <p><b>Seller Panel</b> is your store dashboard:<b> manage products (3–12 photos each), inventory, orders, shipments, returns, earnings & payouts, coupons, reviews, customers, reports, staff, tickets and bank/KYC settings</b> — all in one place.</p>
    <div class="row" style="flex-wrap:wrap">
      <button class="btn orange" onclick="go('seller')">Open seller panel</button>
      <button class="btn ghost" onclick="go('seller-apply')">Apply to sell (free)</button>
    </div>
    <p style="color:var(--muted)">Note: Seller Panel opens only after sign in — and only approved sellers can publish products and receive orders.</p>
  </div>

  <div class="panel" style="background:#0b1e3a;color:#fff;text-align:center">
    <h3>Ready to start?</h3>
    <div class="row" style="justify-content:center;flex-wrap:wrap">
      ${loggedIn
        ?`<button class="cta" onclick="go('home')">Go to main shop</button>`
        :`<button class="cta" onclick="go('auth')">Create free account</button><button class="cta light" onclick="go('auth')">Log in</button>`}
      <button class="cta light" onclick="go('seller-apply')">Become a seller</button>
    </div>
  </div>`;
  try{
    const d=await api("/api/products?per=8").catch(()=>({items:[]}));
    const box=document.getElementById("mainProds");
    if(box) box.innerHTML=(d.items||[]).map(card).join("")||"<p>No products yet.</p>";
  }catch(e){}
}
