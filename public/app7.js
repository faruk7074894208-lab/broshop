const PAGES={
about:{t:"About BRO SHOP",h:`<p><b>BRO SHOP</b> is India's friendly multi-seller marketplace — discover more, shop better.</p><p>We bring together BRO SHOP's own range and trusted independent Indian sellers for fashion, electronics, home, beauty and everyday essentials, all priced in INR (₹) with GST included.</p><h3>Why shop with us?</h3><ul><li>🛍️ Multi-seller marketplace with verified seller stores</li><li>🚚 Free shipping on orders over ₹499 (₹49 below that)</li><li>💵 Cash on Delivery available on eligible orders</li><li>↩️ Easy 7-day returns handled per seller policy</li><li>🔒 Payments confirmed only after server-side verification</li></ul><p>Want to sell? <a href="#" onclick="go('seller-apply');return false">Open your store on BRO SHOP</a>.</p>`},
contact:{t:"Contact us",h:`<p>We usually reply within 1–2 business days. For order-specific help, raising a support ticket is fastest — it keeps your order context attached.</p><div class="row" style="margin:14px 0"><button class="btn orange" onclick="go('support')">Open a support ticket</button><button class="btn ghost" onclick="go('orders')">Track my order</button></div><p>✉️ Email: <b>support@broshop.in</b><br>📍 India · Prices in INR ₹, GST included.</p><h3>Send a quick message</h3><label>Name<input id="ct_name" style="width:100%"></label><label>Email<input id="ct_email" type="email" style="width:100%"></label><label>Message<textarea id="ct_body" rows="4" style="width:100%"></textarea></label><button class="btn" onclick="sendContact()">Send message</button><p id="ct_out" class="sellerline"></p>`},
faq:{t:"FAQ / Help",h:`<div class="faq">
<details><summary>How do I place an order?</summary><p>Browse products, tap <b>Add to Bag</b>, then go to Checkout. Choose a delivery address and pay online or Cash on Delivery. We email/save your order in <b>My Orders</b>.</p></details>
<details><summary>Is Cash on Delivery available?</summary><p>Yes, on orders up to ₹50,000 delivered to a valid 6-digit PIN. Eligibility is checked at checkout.</p></details>
<details><summary>When is shipping free?</summary><p>Free on orders of ₹499 or more (after discount). Below that, a flat ₹49 shipping fee applies.</p></details>
<details><summary>How do payments work?</summary><p>Online payments are confirmed only after our server verifies the payment webhook. An order showing <b>awaiting payment</b> is not yet paid.</p></details>
<details><summary>Can I cancel or return?</summary><p>Unshipped orders can be cancelled from My Orders. Delivered items can be returned within 7 days via the order page — the seller reviews and refunds follow approval.</p></details>
<details><summary>How do I sell on BRO SHOP?</summary><p>Tap <b>Sell on BRO SHOP</b>, apply with your store details, and our admin team reviews applications. After approval you get the Seller Panel to list products (minimum 3 photos per product).</p></details>
<details><summary>Still stuck?</summary><p>Open a ticket on the <a href="#" onclick="go('support');return false">Support page</a>.</p></details></div>`},
privacy:{t:"Privacy policy",h:`<p>Last updated: 2026. This page describes, in plain language, how BRO SHOP handles your data.</p><h3>What we collect</h3><ul><li>Account details (name, email, phone) when you sign up</li><li>Delivery addresses you save for checkout</li><li>Order, payment-status and wishlist records needed to run your orders</li></ul><h3>What we use it for</h3><ul><li>Processing orders, deliveries, returns and support</li><li>Sending order updates and (with your consent) offers</li></ul><h3>Sharing</h3><p>Order details are shared with the seller fulfilling your order. We do not sell your personal data. Payment credentials are handled by the payment provider, never stored in plain text by us.</p><h3>Your choices</h3><p>You can edit your profile and addresses anytime in Account / Settings, and contact support to request account deletion. Order records may be retained briefly for legal/accounting reasons.</p>`},
terms:{t:"Terms & conditions",h:`<p>Last updated: 2026. By using BRO SHOP you agree to these terms.</p><h3>Orders & pricing</h3><ul><li>Prices are in INR (₹) and include GST.</li><li>An order is confirmed when shown in My Orders; stock and totals are re-checked at checkout.</li><li>Online orders are confirmed only after payment verification by our server.</li></ul><h3>Shipping & COD</h3><ul><li>Free shipping over ₹499; ₹49 below that.</li><li>Cash on Delivery is available up to ₹50,000 to valid PIN codes.</li></ul><h3>Returns</h3><p>Items may be returned within 7 days per the seller's return policy. Refunds follow seller/admin approval.</p><h3>Sellers</h3><p>Sellers must list genuine products with at least 3 real photos and fulfil orders promptly. BRO SHOP may suspend stores for policy violations.</p>`},
shipping:{t:"Shipping policy",h:`<ul><li>🚚 Orders over ₹499 ship <b>free</b>; below ₹499 a ₹49 fee applies.</li><li>📦 Sellers usually dispatch within 1–3 business days after confirmation.</li><li>🗺️ Delivery estimates are shown on the order page and tracking updates appear in <b>My Orders → Track</b>.</li><li>💵 COD available up to ₹50,000 to valid 6-digit PINs.</li><li>Please check your items on delivery and report damage via a return request within 7 days.</li></ul>`},
returns:{t:"Returns & refunds",h:`<ul><li>↩️ You can request a return within <b>7 days</b> of delivery from the order page.</li><li>🏪 The seller reviews your request (item received in original condition unless defective).</li><li>💸 Approved refunds are issued to your original payment method / as per seller confirmation, and stock is restocked after receipt.</li><li>❌ COD orders: refunds are processed after the returned item is received and inspected.</li><li>Problems? Open a ticket on the <a href="#" onclick="go('support');return false">Support page</a>.</li></ul>`}
};
function sendContact(){const n=$("#ct_name")?.value.trim(),e=$("#ct_email")?.value.trim(),b=$("#ct_body")?.value.trim();if(!n||!e||!b){toast("Fill name, email and message.");return;}try{let a=JSON.parse(localStorage.getItem("bro_contact_msgs")||"[]");a.push({n,e,b,at:Date.now()});localStorage.setItem("bro_contact_msgs",JSON.stringify(a));}catch(err){}$("#ct_out").textContent="Message saved on this device — thank you, "+n+"! For an urgent order issue, please use Support tickets so we can reply in context.";toast("Message sent.");}
async function vPage(kind){
  const pg=PAGES[kind]||PAGES.about;
  let extra="";
  if(kind==="contact"&&state.user) extra=`<div class="panel"><h3>Your recent messages on this device</h3><div id="ct_list"></div></div>`;
  $("#app").innerHTML=`<h1>${esc(pg.t)}</h1><div class="panel">${pg.h}</div>${extra}`;
  if(kind==="contact"){try{const a=JSON.parse(localStorage.getItem("bro_contact_msgs")||"[]");const el=$("#ct_list");if(el)el.innerHTML=a.length?a.slice(-3).map(m=>`<p>“${esc(m.b)}” <span class="sellerline">— ${esc(m.n)}, ${fmtDate(m.at)}</span></p>`).join(""):"<p class='sellerline'>No messages yet.</p>";}catch(e){}}
}
function vNotfound(){
  $("#app").innerHTML=`<div class="panel empty"><span class="ei">🧭</span><h1>Page not found (404)</h1><p style="color:var(--muted)">This page doesn't exist or has moved. Let's get you back shopping.</p><div class="row" style="justify-content:center"><button class="btn orange" onclick="go('home')">🏠 Home</button><button class="btn ghost" onclick="go('shop')">Shop products</button></div></div>`;
}
async function vSellerApply(){
  if(!state.user) return vAuth();
  $("#app").innerHTML=`<h1>Sell on BRO SHOP</h1><div class="panel"><p>Apply to open your store. An admin reviews every application — you can list products only after approval.</p>
  <form onsubmit="submitApply(event)">${[["store_name","Store name"],["contact","Contact name"],["phone","Phone"],["email","Business email"],["gstin","GSTIN (optional)"],["address","Store address"]].map(([f,t])=>`<label>${t}<input id="ap_${f}" style="width:100%" ${f==="store_name"?"required":""}></label>`).join("")}
  <button class="btn green" style="margin-top:12px">Submit application</button></form></div>`;
}
async function submitApply(e){e.preventDefault();const b={};["store_name","contact","phone","email","gstin","address"].forEach(f=>b[f]=$("#ap_"+f).value);
  try{await api("/api/seller/apply",{method:"POST",body:b});toast("Application submitted for review.");go("account");}catch(err){toast(err.message);}}
const SP_TABS=[["dashboard","📊 Dashboard"],["products","🛍️ Products"],["inventory","📦 Inventory"],["orders","🧾 Orders"],["shipping","🚚 Shipping"],["returns","↩️ Returns"],["earnings","💰 Wallet & Payouts"],["marketing","🎟️ Marketing"],["customers","👥 Customers"],["reviews","⭐ Reviews"],["reports","📈 Reports"],["staff","👨‍💼 Staff"],["support","🎧 Support"],["store","🏪 Store"],["notifications","🔔 Notifications"],["settings","⚙️ Settings"]];
const FULFIL_STATES=["placed","confirmed","processing","ready_to_ship","shipped","out_for_delivery","delivered","cancelled","return_requested","returned","refund_pending","refunded"];
let spTab="dashboard", spRange="last30", spStatusF="", spSearch="", spEditingId=null, spExistingImages=[];
function spTabsHtml(){return `<div class="row" style="flex-wrap:wrap;margin:12px 0">${SP_TABS.map(([k,t])=>`<button class="btn ${spTab===k?"":"ghost"}" onclick="setSpTab('${k}')">${t}</button>`).join("")}</div>`;}
function setSpTab(k){spTab=k;go("seller");}
function setSpRange(r){spRange=r;go("seller");}
function barChart(series){
  if(!series||!series.length) return `<p style="color:var(--muted)">No sales in this period yet.</p>`;
  const max=Math.max(...series.map(s=>s.revenue),1);
  return `<div style="display:flex;align-items:flex-end;gap:4px;height:160px;border-bottom:2px solid #ddd;padding-top:8px">${series.map(s=>`<div title="${esc(s.date)}: ${fmtINR(s.revenue)}" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px"><span style="font-size:10px">${s.revenue>=1000?Math.round(s.revenue/1000)+"k":s.revenue}</span><div style="width:100%;max-width:26px;background:#146c43;border-radius:4px 4px 0 0;height:${Math.max(4,Math.round(s.revenue/max*110))}px"></div><span style="font-size:9px;color:var(--muted)">${esc(String(s.date).slice(5))}</span></div>`).join("")}</div>`;
}
function statCard(label,value){return `<div class="panel" style="min-width:150px;flex:1"><b style="font-size:22px">${value}</b><br><span style="color:var(--muted)">${label}</span></div>`;}
async function vSeller(){
  if(!state.user) return vAuth();
  const meR=await api("/api/seller/me").catch(()=>({seller:null}));
  if(!meR.seller && state.user.role!=="admin"){$("#app").innerHTML=`<div class="panel"><h1>Seller Panel</h1><p>Your seller application is pending or not yet submitted. Only approved sellers can publish products and receive orders.</p><button class="btn" onclick="go('seller-apply')">Apply to sell</button></div>`;return;}
  const title=`<h1>Seller Panel — ${esc(meR.seller?meR.seller.store_name:"BRO SHOP (admin)")}</h1>${spTabsHtml()}`;
  if(spTab==="dashboard"){
    const d=await api("/api/seller/dashboard?range="+spRange).catch(()=>null);
    if(!d){$("#app").innerHTML=title+`<div class="err">Could not load dashboard.</div>`;return;}
    const ranges=[["today","Today"],["yesterday","Yesterday"],["last7","Last 7 Days"],["last30","Last 30 Days"],["thisMonth","This Month"],["lastMonth","Last Month"],["all","All Time"]];
    $("#app").innerHTML=title+`
    <div class="row" style="flex-wrap:wrap">${ranges.map(([k,t])=>`<button class="btn ${spRange===k?"":"ghost"}" onclick="setSpRange('${k}')">${t}</button>`).join("")}
    <label>Custom: <input type="date" id="spFrom"> <input type="date" id="spTo"> <button class="btn ghost" onclick="applyCustomRange()">Apply</button></label></div>
    <div class="row" style="flex-wrap:wrap;margin-top:12px">
      ${statCard("Revenue (period)",fmtINR(d.totalRevenue))}${statCard("Today's Revenue",fmtINR(d.todaysRevenue))}${statCard("This Month",fmtINR(d.monthRevenue))}
      ${statCard("Available Balance",fmtINR(d.availableBalance))}${statCard("Pending Payments",fmtINR(d.pendingPayments))}${statCard("Total Commission (10%)",fmtINR(d.totalCommission))}
    </div>
    <div class="row" style="flex-wrap:wrap;margin-top:12px">
      ${statCard("Total Orders",d.totalOrders)}${statCard("Pending Orders",d.pendingOrders)}${statCard("Processing",d.processingOrders)}${statCard("Completed",d.completedOrders)}${statCard("Cancelled",d.cancelledOrders)}
      ${statCard("Products (active/total)",d.activeProducts+"/"+d.totalProducts)}${statCard("Out of Stock",d.outOfStock)}${statCard("Low Stock",d.lowStock)}${statCard("Customers",d.totalCustomers)}${statCard("Avg Rating","★ "+(d.avgRating||0))}
    </div>
    <div class="panel"><h3>Sales performance</h3>${barChart(d.salesSeries)}</div>
    <div class="row"><div class="panel" style="flex:1"><h3>Orders by status</h3>${Object.entries(d.orderStatus||{}).map(([k,v])=>`<p>${esc(k)}: <b>${v}</b></p>`).join("")||"<p>No orders yet.</p>"}</div>
    <div class="panel" style="flex:1"><h3>Top-selling products</h3>${(d.topSelling||[]).map(t=>`<p>${esc(t.title)} — <b>${t.qty} sold</b></p>`).join("")||"<p>No sales yet.</p>"}</div></div>
    <div class="panel"><h3>Recent orders</h3><table><tr><th>Order</th><th>Status</th><th>Payment</th><th>Total</th><th>Date</th></tr>${(d.recentOrders||[]).map(o=>`<tr><td>${esc(o.order_number||"")}</td><td><span class="badge">${esc(o.status||"")}</span></td><td>${esc(o.payment_method||"")}</td><td>${fmtINR(o.total)}</td><td>${new Date(o.created_at).toLocaleDateString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='5'>No orders yet.</td></tr>"}</table></div>
    <div class="panel"><h3>Recent transactions</h3><table><tr><th>Product</th><th>Qty</th><th>Amount</th><th>Status</th><th>Date</th></tr>${(d.recentTransactions||[]).map(t=>`<tr><td>${esc(t.title)}</td><td>${t.qty}</td><td>${fmtINR(t.amount)}</td><td><span class="badge">${esc(t.status)}</span></td><td>${new Date(t.created_at).toLocaleDateString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='5'>No transactions yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="products"){
    const products=await api("/api/seller/products").catch(()=>[]);
    const cats=await api("/api/categories").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>${spEditingId?"Edit product":"Add product"}</h3>
    <form onsubmit="saveSellerProduct(event)">
    <label>Product name<input id="sp_title" required style="width:100%"></label>
    <label>Short description<input id="sp_short" style="width:100%"></label>
    <label>Description<textarea id="sp_desc" rows="3" style="width:100%"></textarea></label>
    <div class="row"><label>Category<select id="sp_cat"><option value="">— Select —</option>${cats.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
    <label>Subcategory<input id="sp_subcat"></label><label>Brand<input id="sp_brand"></label><label>SKU<input id="sp_sku" placeholder="auto if blank"></label></div>
    <div class="row"><label>Sale price ₹<input id="sp_price" type="number" min="0" required></label><label>Regular price (compare) ₹<input id="sp_cmp" type="number" min="0"></label>
    <label>Purchase cost ₹<input id="sp_cost" type="number" min="0"></label><label>Stock<input id="sp_stock" type="number" min="0" value="10"></label>
    <label>Min stock alert<input id="sp_minalert" type="number" min="0" value="5" style="width:80px"></label>
    <label>Status<select id="sp_status"><option value="draft">Draft</option><option value="published">Published</option></select></label></div>
    <div class="row"><label>Barcode<input id="sp_barcode"></label><label>Color<input id="sp_color"></label><label>Size<input id="sp_size"></label><label>Material<input id="sp_material"></label>
    <label>Weight<input id="sp_weight" placeholder="e.g. 500g"></label><label>Dimensions<input id="sp_dims" placeholder="LxBxH cm"></label><label>Warranty<input id="sp_warranty"></label></div>
    <div class="row"><label>Shipping info<input id="sp_shipinfo" placeholder="Free shipping etc."></label><label>Tax info<input id="sp_taxinfo" placeholder="GST included"></label>
    <label>Tags (comma)<input id="sp_tags"></label></div>
    <div class="row"><label>SEO title<input id="sp_seotitle"></label><label>SEO description<input id="sp_seodesc"></label></div>
    <label>Product photos — minimum 3 to maximum 12 photos (no link needed). ${spEditingId?"Leave empty to keep existing photos.":""}<input type="file" accept="image/*" id="sp_files" multiple></label>
    <div id="sp_preview" class="row" style="margin:8px 0"></div>
    <div class="row"><button class="btn">${spEditingId?"Save changes":"Create product"}</button>${spEditingId?`<button type="button" class="btn ghost" onclick="cancelEditProduct()">Cancel edit</button>`:""}</div>
    </form></div>
    <div class="panel"><h3>Bulk upload (CSV)</h3><p style="color:var(--muted)">Columns: title,price,stock,description,category slug? Use <b>image_urls</b> separated by <b>;</b> (3–12 photos per product). Header row required.</p>
    <input type="file" accept=".csv,text/csv" id="sp_csvfile"><button class="btn ghost" onclick="importCsv()">Import CSV</button> <span id="csvOut"></span></div>
    <div class="panel"><h3>Your products</h3><table><tr><th></th><th>Title</th><th>SKU</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr>
    ${products.map(p=>`<tr><td>${p.image?`<img src="${esc(p.image)}" style="width:48px;height:48px;object-fit:cover;border-radius:6px" alt="">`:""}</td><td>${esc(p.title)}</td><td>${esc(p.sku||"")}</td><td>${fmtINR(p.price)}</td><td>${p.stock}</td><td><span class="badge">${esc(p.status)}</span>${p.active===false?" (inactive)":""}</td>
    <td><button class="btn ghost" onclick="editProductFull('${p.id}')">Edit</button> <button class="btn ghost" onclick="duplicateProduct('${p.id}')">Duplicate</button> <button class="btn ghost" onclick="toggleProduct('${p.id}','${esc(p.status)}',${p.active===false})">${p.status==="published"?"Unpublish":"Publish"}</button> <button class="btn ghost" onclick="archiveProduct('${p.id}')">Archive</button></td></tr>`).join("")||"<tr><td colspan='7'>No products yet. Add your first product above (min 3 photos).</td></tr>"}</table></div>`;
    setTimeout(()=>{$("#sp_files")?.addEventListener("change",previewPhotos);previewPhotos();},0);
    return;
  }
  if(spTab==="inventory"){
    const d=await api("/api/seller/inventory").catch(()=>({items:[],history:[]}));
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Inventory</h3><p style="color:var(--muted)">Stock auto-deducts when an order is placed and restores on cancel/return. Adjust manually below (history is recorded).</p>
    <table><tr><th>Product</th><th>SKU</th><th>Barcode</th><th>Stock</th><th>Reserved</th><th>Alert ≤</th><th>Adjust (+/-)</th><th></th></tr>
    ${(d.items||[]).map(p=>`<tr><td>${esc(p.title)} ${p.stock<=0?'<span class="badge" style="background:#ffe9e9;color:#b00020">OUT</span>':p.stock<=(p.min_stock_alert||5)?'<span class="badge">LOW</span>':""}</td><td>${esc(p.sku||"")}</td><td>${esc(p.barcode||"")}</td>
    <td><input id="stock_${p.id}" type="number" value="${p.stock}" style="width:70px"></td><td>${p.reserved||0}</td><td>${p.min_stock_alert||5}</td>
    <td><button class="btn ghost" onclick="adjustStock('${p.id}',1)">+1day</button></td><td><button class="btn" onclick="setStock('${p.id}')">Set stock</button></td></tr>`).join("")||"<tr><td colspan='8'>No products yet.</td></tr>"}</table></div>
    <div class="panel"><h3>Stock history</h3><table><tr><th>Product</th><th>Change</th><th>Reason</th><th>When</th></tr>${(d.history||[]).map(h=>`<tr><td>${esc(h.product_id||"").slice(0,8)}…</td><td>${h.change_qty>0?"+":""}${h.change_qty}</td><td>${esc(h.reason||"")}</td><td>${new Date(h.created_at).toLocaleString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='4'>No stock movements yet.</td></tr>"}</table></div>`;
    return;
  }
