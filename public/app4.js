async function vCart(){
  const c=await api("/api/cart?guest_id="+state.guest_id).catch(()=>({items:[],subtotal:0})); state.cart=c.items;
  if(!c.items.length){$("#app").innerHTML=`<h1>Your bag</h1>`+emptyState("🛍️","Your bag is empty",state.user?"Add something you love — it will show up here.":"Sign in, then add products to your bag.","Browse products","go('shop')");return;}
  const groups={}; c.items.forEach(i=>{const k=i.seller_name||"BRO SHOP";(groups[k]=groups[k]||[]).push(i);});
  $("#app").innerHTML=`<h1>Your bag</h1>
  ${Object.entries(groups).map(([sname,its])=>`<div class="panel"><div class="row space"><b>🏪 ${esc(sname)}</b>${its[0].seller_id?`<button class="btn ghost sm" onclick="go('store','${its[0].seller_id}')">Visit store</button>`:""}</div>
  ${its.map(i=>`<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);flex-wrap:wrap;align-items:center"><img src="${esc(i.image||PH)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;cursor:pointer" onclick="go('product','${i.product_id}')">
  <div style="flex:1;min-width:160px"><b>${esc(i.title||"Product")}</b><br><span class="price">${fmtINR(i.price)}</span> ${i.compare_at&&i.compare_at>i.price?`<span class="old">${fmtINR(i.compare_at)}</span>`:""}<br><span class="sellerline">${i.stock>0?i.stock+" in stock":"Out of stock"}</span></div>
  <div class="row"><button class="btn ghost sm" onclick="setCartQty('${i.product_id}',${i.qty-1})">−</button><b>${i.qty}</b><button class="btn ghost sm" onclick="setCartQty('${i.product_id}',${i.qty+1})">+</button></div>
  <b>${fmtINR(i.price*i.qty)}</b>
  <div class="row"><button class="btn ghost sm" onclick="saveLater('${i.product_id}')">Save for later</button><button class="btn ghost sm" onclick="removeCart('${i.product_id}')">Remove</button></div></div>`).join("")}</div>`).join("")}
  <div class="panel"><div class="kv"><span>Subtotal</span><b>${fmtINR(c.subtotal)}</b></div><p style="color:var(--muted)">Shipping & discount calculated at checkout · Free shipping over ₹499.</p>
  ${c.subtotal<499?`<p><span class="badge warn">Add ${fmtINR(499-c.subtotal)} more for FREE shipping</span></p>`:`<p><span class="badge">You unlocked FREE shipping 🎉</span></p>`}
  <div class="row" style="margin-top:10px"><button class="btn orange" onclick="go('${state.user?"checkout":"auth"}')">${state.user?"Proceed to Checkout":"Sign in to checkout"}</button><button class="btn ghost" onclick="go('shop')">Continue shopping</button></div></div>`;
}
async function setCartQty(pid,q){if(q<1){removeCart(pid);return;}try{await api("/api/cart/add",{method:"POST",body:{product_id:pid,qty:q,guest_id:state.guest_id}});await refreshCartCount();vCart();}catch(e){toast(e.message);}}
async function saveLater(pid){try{await api("/api/cart/save-later",{method:"POST",body:{product_id:pid}});await refreshCartCount();loadWishIds();toast("Saved for later.");vCart();}catch(e){toast(e.message);}}
async function removeCart(pid){await api("/api/cart/remove",{method:"POST",body:{product_id:pid,guest_id:state.guest_id}});await refreshCartCount();go("cart");}
async function vCheckout(){
  if(!state.user) return vAuth();
  state.addresses=await api("/api/addresses").catch(()=>[]);
  const savedCoupon=localStorage.getItem("bro_coupon")||"";
  let availCoupons=[]; try{availCoupons=await api("/api/coupons");}catch(e){}
  $("#app").innerHTML=`<h1>Checkout</h1><div id="coError"></div>
  <div class="steps"><span class="on">1 · Address</span><span class="on">2 · Payment</span><span>3 · Done</span></div>
  <div class="detail" style="grid-template-columns:1.3fr 1fr;align-items:start"><div>
  <div class="panel"><h3>1. Delivery address</h3>
  ${state.addresses.map(a=>`<label style="display:flex;gap:8px;align-items:flex-start"><input type="radio" name="addr" value="${a.id}" ${a.is_default?"checked":""} style="margin-top:4px"><span><b>${esc(a.recipient)}</b> · ${esc(a.phone||"")}<br>${esc(a.line1)}${a.line2?", "+esc(a.line2):""}, ${esc(a.city)}, ${esc(a.state)} — <b>${esc(a.postal_code||a.pin||"")}</b> ${a.is_default?'<span class="badge">Default</span>':""}</span></label>`).join("")||"<p>No saved address — add one below.</p>"}
  <details style="margin-top:10px"><summary style="font-weight:800;cursor:pointer;min-height:40px">+ Add a new address</summary>
  ${[["recipient","Recipient name"],["phone","Phone"],["line1","Address line 1"],["line2","Address line 2 (optional)"],["city","City"],["state","State"],["pin","PIN code (6 digits)"]].map(([f,t])=>`<label>${t}<input id="addr_${f}" style="width:100%" inputmode="${f==="pin"?"numeric":"text"}"></label>`).join("")}
  <label><input type="checkbox" id="addr_default"> Set as default address</label><button class="btn ghost sm" onclick="saveAddress()">Save address</button></details></div>
  <div class="panel"><h3>2. Payment</h3>
  <label style="display:flex;gap:8px;align-items:flex-start"><input type="radio" name="pay" value="cod" checked style="margin-top:4px"><span><b>Cash on Delivery</b><br><span class="sellerline">Pay at your door (orders up to ₹50,000 to a valid 6-digit PIN).</span></span></label>
  <label style="display:flex;gap:8px;align-items:flex-start"><input type="radio" name="pay" value="online" style="margin-top:4px"><span><b>Pay online</b><br><span class="sellerline">Card / UPI via payment gateway. Your order is confirmed only after the server verifies payment.</span></span></label>
  <label style="margin-top:14px"><input type="checkbox" id="termsCk"> I agree to the <a href="#" onclick="go('page','terms');return false">Terms</a> &amp; <a href="#" onclick="go('page','privacy');return false">Privacy Policy</a></label>
  </div></div>
  <div class="panel"><h3>Order summary</h3>
  <label>Coupon code</label><div class="row"><input id="coupon" placeholder="e.g. WELCOME10" value="${esc(savedCoupon)}" style="flex:1;min-width:140px;text-transform:uppercase"><button class="btn ghost sm" onclick="quote()">Apply</button></div>
  ${availCoupons.length?`<div class="chips">${availCoupons.slice(0,6).map(c=>`<button onclick="document.querySelector('#coupon').value='${esc(c.code)}';quote()">🎟️ ${esc(c.code)}</button>`).join("")}</div>`:""}
  <div id="quoteBox" style="margin-top:12px"><p>Calculating…</p></div>
  <button class="btn green" id="placeBtn" style="width:100%;margin-top:12px" onclick="placeOrder()">Place order securely</button>
  <p class="sellerline" style="text-align:center;margin-top:8px">Prices, stock and totals are re-checked on the server.</p></div></div>`;
  await quote();
}
async function saveAddress(){const b={};["recipient","phone","line1","line2","city","state","pin"].forEach(f=>b[f]=$("#addr_"+f).value);b.is_default=$("#addr_default").checked;
  if(!b.recipient||!b.line1||!b.city||!b.state||!/^[1-9][0-9]{5}$/.test(b.pin)){toast("Fill recipient, address, city, state and a valid 6-digit PIN.");return;}
  try{await api("/api/addresses",{method:"POST",body:b});toast("Address saved.");vCheckout();}catch(e){toast(e.message);}}
async function quote(){
  const addrId=document.querySelector('input[name=addr]:checked')?.value||"";
  const addr=state.addresses.find(a=>a.id===addrId);
  const method=document.querySelector('input[name=pay]:checked')?.value||"cod";
  try{const q=await api("/api/checkout/quote",{method:"POST",body:{guest_id:state.guest_id,coupon:$("#coupon")?.value||"",payment_method:method,pin:addr?.pin||addr?.postal_code||""}});
    state.quote=q;
    const groups={}; (q.items||[]).forEach(i=>{const k=i.seller_name||"BRO SHOP";(groups[k]=groups[k]||[]).push(i);});
    $("#quoteBox").innerHTML=`${Object.entries(groups).map(([s,its])=>`<p style="font-size:12px;color:var(--muted);margin:8px 0 2px">🏪 ${esc(s)}</p>`+its.map(i=>`<div class="kv"><span>${esc(i.title)} × ${i.qty}</span><b>${fmtINR(i.price*i.qty)}</b></div>`).join("")).join("")}
    <div class="kv"><span>Subtotal</span><b>${fmtINR(q.subtotal)}</b></div>${q.discount?`<div class="kv"><span>Coupon discount</span><b>−${fmtINR(q.discount)}</b></div>`:""}
    <div class="kv"><span>Shipping</span><b>${q.shipping?fmtINR(q.shipping):"Free"}</b></div>
    <div class="kv" style="border:0;font-size:17px"><span><b>Total</b></span><b>${fmtINR(q.total)}</b></div>
    ${method==="cod"?`<p>${q.cod_eligible?'<span class="badge">Cash on Delivery available</span>':'<span class="badge bad">COD not available for this PIN/total — choose online payment</span>'}</p>`:`<p><span class="badge warn">Online: you'll confirm payment next; order is confirmed after server verification.</span></p>`}`;
  }catch(e){$("#quoteBox").innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}
document.addEventListener("change",e=>{if(e.target.name==="pay"||e.target.name==="addr")quote();});
async function placeOrder(){
  if(!document.querySelector("#termsCk")?.checked){toast("Please accept the Terms to place your order.");return;}
  const addrId=document.querySelector('input[name=addr]:checked')?.value;
  if(!addrId){toast("Add or select a delivery address first.");return;}
  const method=document.querySelector('input[name=pay]:checked').value;
  const btn=$("#placeBtn"); btn.disabled=true; btn.textContent="Placing order…";
  try{const o=await api("/api/checkout",{method:"POST",body:{guest_id:state.guest_id,address_id:addrId,payment_method:method,coupon:$("#coupon")?.value||"",idempotency_key:"web-"+Date.now()}});
    localStorage.setItem("bro_last_order",JSON.stringify(o)); localStorage.removeItem("bro_coupon");
    await refreshCartCount(); go("order-success",o.order_number);
  }catch(e){$("#coError").innerHTML=`<div class="err">${esc(e.message)}</div>`;btn.disabled=false;btn.textContent="Place order securely";}
}
