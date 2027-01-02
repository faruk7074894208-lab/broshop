async function vAuth(){
  $("#app").innerHTML=`<h1>Welcome to BRO SHOP</h1><p style="color:var(--muted)">Sign in or create an account to shop, track orders and manage your wishlist.</p><div class="detail" style="align-items:start">
  <form class="panel" onsubmit="doLogin(event)"><h3>Sign in</h3><label>Email<input id="li_email" type="email" required style="width:100%"></label><label>Password</label><div class="row" style="flex-wrap:nowrap"><input id="li_pass" type="password" required style="flex:1"><button type="button" class="btn ghost sm" onclick="togglePw('li_pass',this)">Show</button></div><button id="loginBtn" class="btn orange" style="margin-top:12px;width:100%">Sign in</button></form>
  <form class="panel" onsubmit="doSignup(event)"><h3>Create account</h3><label>Name<input id="su_name" style="width:100%"></label><label>Email<input id="su_email" type="email" required style="width:100%"></label><label>Phone<input id="su_phone" style="width:100%"></label><label>Password (6+ characters)</label><div class="row" style="flex-wrap:nowrap"><input id="su_pass" type="password" required minlength="6" style="flex:1"><button type="button" class="btn ghost sm" onclick="togglePw('su_pass',this)">Show</button></div><label>Confirm password</label><input id="su_pass2" type="password" required style="width:100%"><button class="btn" style="margin-top:12px;width:100%">Create account</button><p class="sellerline">By creating an account you agree to our <a href="#" onclick="go('page','terms');return false">Terms</a>.</p></form></div>
  <div class="panel"><h3>Forgot password?</h3><div class="row"><input id="rs_email" type="email" placeholder="Email" style="flex:1;min-width:200px"><button class="btn ghost" onclick="doReset()">Reset password</button></div><p style="color:var(--muted)">A reset email will be sent to your address. It never reveals whether an account exists.</p></div>`;
}
function togglePw(id,btn){const el=$("#"+id);if(!el)return;const show=el.type==="password";el.type=show?"text":"password";if(btn)btn.textContent=show?"Hide":"Show";}
async function doLogin(e){e.preventDefault();try{const r=await api("/api/auth/login",{method:"POST",body:{email:$("#li_email").value,password:$("#li_pass").value}});setSession(r);toast("Welcome back, "+(r.user.name||"")+"!");loadWishIds();go(state.user.role==="admin"?"admin":"home");}catch(err){toast(err.message);}}
async function doSignup(e){e.preventDefault();if($("#su_pass").value!==$("#su_pass2").value){toast("Passwords do not match.");return;}try{const r=await api("/api/auth/signup",{method:"POST",body:{name:$("#su_name").value,email:$("#su_email").value,phone:$("#su_phone").value,password:$("#su_pass").value,guest_id:state.guest_id}});setSession(r);toast("Account created. Your bag was kept.");loadWishIds();go("home");}catch(err){toast(err.message);}}
async function doReset(){try{const r=await api("/api/auth/reset",{method:"POST",body:{email:$("#rs_email").value}});toast(r.message||"If the account exists, a reset email was sent.");}catch(e){toast(e.message);}}
function setSession(r){state.user=r.user;state.token=r.token;localStorage.setItem("bro_user",JSON.stringify(r.user));localStorage.setItem("bro_token",r.token);syncNav();}
async function logout(){await api("/api/auth/logout",{method:"POST",body:{}}).catch(()=>{});state.user=null;state.token="";state.wishIds=[];localStorage.removeItem("bro_user");localStorage.removeItem("bro_token");syncNav();toast("Signed out.");go("home");}
async function vAccount(){
  if(!state.user) return vAuth();
  let prof=state.user; try{const pr=await api("/api/profile"); if(pr.user) prof={...state.user,...pr.user};}catch(e){}
  const [orders,wish]=await Promise.all([api("/api/orders").catch(()=>[]),api("/api/wishlist/items").catch(()=>({items:[]}))]);
  const isSeller=state.user.role==="seller"||state.user.role==="admin";
  $("#app").innerHTML=`<h1>Hi, ${esc(prof.name||"there")} 👋</h1><p style="color:var(--muted)">${esc(prof.email)} · <span class="badge">${esc(prof.role||"customer")}</span></p>
  <div class="row" style="margin:14px 0">${[[(orders||[]).length,"Orders"],[((wish||{}).items||[]).length,"Wishlist"]].map(([n,t])=>`<div class="panel" style="min-width:140px;flex:1;margin:0;text-align:center"><b style="font-size:24px">${n}</b><br><span style="color:var(--muted)">${t}</span></div>`).join("")}</div>
  <button class="menurow" onclick="go('orders')"><span>📦</span><div>My orders<small>Track, cancel, return &amp; invoices</small></div></button>
  <button class="menurow" onclick="go('wishlist')"><span>♥</span><div>Wishlist<small>Saved products</small></div></button>
  <button class="menurow" onclick="go('addresses')"><span>📍</span><div>Addresses<small>Saved delivery addresses</small></div></button>
  <button class="menurow" onclick="go('coupons')"><span>🎟️</span><div>Coupons &amp; offers<small>Active discount codes</small></div></button>
  <button class="menurow" onclick="go('returns')"><span>↩️</span><div>My returns<small>Return &amp; refund status</small></div></button>
  <button class="menurow" onclick="go('support')"><span>🎧</span><div>Support<small>Raise a ticket, ask us anything</small></div></button>
  <button class="menurow" onclick="go('settings')"><span>⚙️</span><div>Settings<small>Profile &amp; password</small></div></button>
  ${isSeller?`<button class="menurow" onclick="go('seller')"><span>🏪</span><div>Seller panel<small>Manage your store</small></div></button>`:`<button class="menurow" onclick="go('seller-apply')"><span>🏪</span><div>Become a seller<small>Open your own store on BRO SHOP</small></div></button>`}
  ${state.user.role==="admin"?`<button class="menurow" onclick="go('admin')"><span>🛡️</span><div>Admin panel<small>Marketplace management</small></div></button>`:""}
  <div class="panel"><h3>Profile</h3>
  <label>Name<input id="pf_name" value="${esc(prof.name||"")}" style="width:100%"></label><label>Phone<input id="pf_phone" value="${esc(prof.phone||"")}" style="width:100%"></label>
  <div class="row" style="margin-top:10px"><button class="btn orange" onclick="saveProfile()">Save profile</button><button class="btn ghost" onclick="logout()">Sign out</button></div></div>
  <div class="panel"><h3>Quick links</h3><div class="row"><button class="btn ghost sm" onclick="go('page','faq')">FAQ</button><button class="btn ghost sm" onclick="go('page','contact')">Contact</button><button class="btn ghost sm" onclick="go('page','shipping')">Shipping</button><button class="btn ghost sm" onclick="go('page','returns')">Returns</button></div></div>`;
}
async function saveProfile(){try{const r=await api("/api/profile",{method:"POST",body:{name:$("#pf_name").value,phone:$("#pf_phone").value}});state.user=r.user;localStorage.setItem("bro_user",JSON.stringify(r.user));syncNav();toast("Profile saved.");if(state.view==="account")vAccount();}catch(e){toast(e.message);}}
async function vAddresses(){
  if(!state.user) return vAuth();
  state.addresses=await api("/api/addresses").catch(()=>[]);
  $("#app").innerHTML=`<h1>Delivery addresses</h1>
  ${state.addresses.map(a=>`<div class="panel"><div class="row space"><b>${esc(a.recipient)} ${a.is_default?'<span class="badge">Default</span>':""}</b><span class="sellerline">${esc(a.phone||"")}</span></div>
  <p>${esc(a.line1||"")}${a.line2?", "+esc(a.line2):""}<br>${esc(a.city||"")}, ${esc(a.state||"")} — <b>${esc(a.postal_code||a.pin||"")}</b></p>
  <div class="row"><button class="btn ghost sm" onclick="fillAddrEdit('${a.id}')">Edit</button>${!a.is_default?`<button class="btn ghost sm" onclick="setDefaultAddr('${a.id}')">Set default</button>`:""}<button class="btn ghost sm" onclick="delAddr('${a.id}')">Delete</button></div></div>`).join("")||emptyState("📍","No addresses yet","Add your first delivery address below.")}
  <div class="panel"><h3 id="addrFormTitle">Add address</h3><input type="hidden" id="ad_id">
  ${[["recipient","Recipient name"],["phone","Phone"],["line1","Address line 1"],["line2","Address line 2 (optional)"],["city","City"],["state","State"],["pin","PIN code (6 digits)"]].map(([f,t])=>`<label>${t}<input id="ad_${f}" style="width:100%"></label>`).join("")}
  <label><input type="checkbox" id="ad_default"> Set as default</label>
  <div class="row" style="margin-top:8px"><button class="btn orange" onclick="saveAddrForm()">Save address</button><button class="btn ghost" onclick="clearAddrForm()">Clear</button></div></div>`;
}
function fillAddrEdit(id){const a=state.addresses.find(x=>x.id===id);if(!a)return;$("#ad_id").value=a.id;$("#addrFormTitle").textContent="Edit address";$("#ad_recipient").value=a.recipient||"";$("#ad_phone").value=a.phone||"";$("#ad_line1").value=a.line1||"";$("#ad_line2").value=a.line2||"";$("#ad_city").value=a.city||"";$("#ad_state").value=a.state||"";$("#ad_pin").value=a.postal_code||a.pin||"";$("#ad_default").checked=!!a.is_default;window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"});}
function clearAddrForm(){["id","recipient","phone","line1","line2","city","state","pin"].forEach(f=>{const el=$("#ad_"+f);if(el)el.value="";});const t=$("#addrFormTitle");if(t)t.textContent="Add address";}
async function saveAddrForm(){const b={};["recipient","phone","line1","line2","city","state","pin"].forEach(f=>b[f]=$("#ad_"+f).value);b.is_default=$("#ad_default").checked;const id=$("#ad_id").value;
  if(!b.recipient||!b.line1||!b.city||!b.state||!/^[1-9][0-9]{5}$/.test(b.pin)){toast("Fill recipient, address, city, state and a valid 6-digit PIN.");return;}
  try{if(id){await api("/api/addresses",{method:"PATCH",body:{id,...b}});toast("Address updated.");}else{await api("/api/addresses",{method:"POST",body:b});toast("Address saved.");}vAddresses();}catch(e){toast(e.message);}}
async function setDefaultAddr(id){try{await api("/api/addresses",{method:"PATCH",body:{id,is_default:true}});toast("Default address updated.");vAddresses();}catch(e){toast(e.message);}}
async function saveAddr2(){const b={};["recipient","phone","line1","line2","city","state","pin"].forEach(f=>b[f]=$("#ad_"+f).value);await api("/api/addresses",{method:"POST",body:b});vAccount();}
async function delAddr(id){if(!confirm("Delete this address?"))return;await api("/api/addresses/"+id,{method:"DELETE"});vAddresses();}
async function vCoupons(){
  const rows=await api("/api/coupons").catch(()=>[]);
  $("#app").innerHTML=`<h1>Coupons &amp; offers</h1><p style="color:var(--muted)">Active codes you can apply at checkout.</p>
  ${rows&&rows.length?`<div class="grid mini">${rows.map(c=>`<div class="panel" style="margin:0"><div style="font-size:28px">🎟️</div><b style="font-size:18px">${esc(c.code)}</b><p>${c.offer_type==="pct"?`<b>${c.pct}% OFF</b>`:`<b>${fmtINR(c.value)} OFF</b>`}<br><span class="sellerline">${c.min_spend?`Min spend ${fmtINR(c.min_spend)}`:"No minimum spend"}${c.expires_at?`<br>Expires ${fmtDate(c.expires_at)}`:""}${c.max_uses?`<br>Uses: ${c.used||0}/${c.max_uses}`:""}</span></p><div class="row"><button class="btn ghost sm" onclick="copyCode('${esc(c.code)}')">Copy code</button><button class="btn orange sm" onclick="applyCouponGo('${esc(c.code)}')">Apply at checkout</button></div></div>`).join("")}</div>`:emptyState("🎟️","No active coupons","Check back during sales — new offers appear here.","Browse products","go('shop')")}`;
}
function applyCouponGo(code){localStorage.setItem("bro_coupon",code);toast("Coupon "+code+" saved — applied at checkout.");go(state.user?"checkout":"auth");}
async function vSupport(){
  if(!state.user) return vAuth();
  const tickets=await api("/api/my/tickets").catch(()=>[]);
  const sellerId=state.supportSeller||"";
  $("#app").innerHTML=`<h1>Support</h1><p style="color:var(--muted)">Questions about an order, payment, return or a product? Open a ticket — we and the seller reply here.</p>
  <div class="panel"><h3>Open a new ticket</h3>
  <label>Subject<input id="ms_sub" style="width:100%" placeholder="e.g. Where is my order?"></label>
  <div class="row"><label style="flex:1">Category<select id="ms_cat" style="width:100%"><option value="order">Order &amp; delivery</option><option value="payment">Payment</option><option value="return">Return &amp; refund</option><option value="product">Product question</option><option value="account">Account</option><option value="general">General</option></select></label>
  <label style="flex:1">Order ID (optional)<input id="ms_order" style="width:100%" placeholder="Paste order ID from My Orders"></label></div>
  ${sellerId?`<input type="hidden" id="ms_seller" value="${esc(sellerId)}"><p class="sellerline">This ticket will go to the seller's support inbox.</p>`:""}
  <label>Message<textarea id="ms_body" rows="4" style="width:100%" placeholder="Describe your issue…"></textarea></label>
  <button class="btn orange" onclick="createMyTicket()">Open ticket</button></div>
  <h2>My tickets</h2>
  ${tickets&&tickets.length?tickets.map(t=>`<div class="panel"><div class="row space"><b>${esc(t.subject)}</b><span>${statusBadge(t.status||"open")}</span></div><p class="sellerline">${esc(t.category||"general")} · ${fmtDate(t.updated_at||t.created_at)} · ${(t.replies||[]).length} message(s)</p><button class="btn ghost sm" onclick="go('ticket','${t.id}')">Open conversation →</button></div>`).join(""):emptyState("🎧","No tickets yet","Your support conversations will appear here.")}
  <div class="panel"><h3>Quick help</h3><div class="row"><button class="btn ghost sm" onclick="go('page','faq')">FAQ</button><button class="btn ghost sm" onclick="go('page','contact')">Contact us</button><button class="btn ghost sm" onclick="go('page','shipping')">Shipping policy</button><button class="btn ghost sm" onclick="go('page','returns')">Returns &amp; refunds</button></div></div>`;
}
async function createMyTicket(){const subject=$("#ms_sub")?.value.trim();if(!subject){toast("Subject is required.");return;}const b={subject,category:$("#ms_cat").value,body:$("#ms_body")?.value||"",order_id:$("#ms_order")?.value.trim()||"",seller_id:$("#ms_seller")?.value||""};try{const t=await api("/api/my/tickets",{method:"POST",body:b});state.supportSeller="";toast("Ticket opened.");go("ticket",t.id);}catch(e){toast(e.message);}}
async function vTicket(id){
  if(!state.user) return vAuth();
  const tickets=await api("/api/my/tickets").catch(()=>[]);
  const t=(tickets||[]).find(x=>x.id===id);
  if(!t){$("#app").innerHTML=`<div class="err">Ticket not found.</div><button class="btn ghost" style="margin-top:10px" onclick="go('support')">← Support</button>`;return;}
  $("#app").innerHTML=`<button class="btn ghost" onclick="go('support')">← All tickets</button>
  <h1>${esc(t.subject)}</h1><p class="sellerline">${esc(t.category||"general")} · <span>${statusBadge(t.status||"open")}</span> · Updated ${fmtDate(t.updated_at||t.created_at)}</p>
  <div class="panel" id="tkBox">${(t.replies||[]).map(r=>`<div style="text-align:${r.sender_role==="customer"?"right":"left"};margin:10px 0"><span class="badge ${r.sender_role==="customer"?"blue":""}" style="white-space:normal;text-align:left;display:inline-block;max-width:85%;padding:10px 12px">${esc(r.body)}</span><br><small style="color:var(--muted)">${esc(r.sender_role)} · ${fmtDate(r.created_at)}</small></div>`).join("")||"<p>No messages yet.</p>"}</div>
  <div class="row"><input id="tk_in" placeholder="Reply…" style="flex:1" onkeydown="if(event.key==='Enter')replyMyTicket('${t.id}')"><button class="btn orange" onclick="replyMyTicket('${t.id}')">Send</button></div>`;
}
async function replyMyTicket(id){const v=$("#tk_in")?.value.trim();if(!v){toast("Write a message first.");return;}try{await api("/api/my/tickets/"+id,{method:"POST",body:{body:v}});toast("Reply sent.");vTicket(id);}catch(e){toast(e.message);}}
async function vSettings(){
  if(!state.user) return vAuth();
  let prof=state.user; try{const pr=await api("/api/profile"); if(pr.user) prof={...state.user,...pr.user};}catch(e){}
  $("#app").innerHTML=`<h1>Settings</h1>
  <div class="panel"><h3>Profile</h3><label>Name<input id="pf_name" value="${esc(prof.name||"")}" style="width:100%"></label><label>Phone<input id="pf_phone" value="${esc(prof.phone||"")}" style="width:100%"></label><p class="sellerline">Email: ${esc(prof.email)} (used for sign-in)</p><button class="btn orange" onclick="saveProfile()">Save profile</button></div>
  <div class="panel"><h3>Change password</h3><p class="sellerline">Signed in as ${esc(prof.email||"")}. Use a strong password you don't reuse elsewhere.</p><label>New password<input id="sec_pw" type="password" style="width:100%" placeholder="At least 6 characters"></label><button class="btn" onclick="changePassword()">Change password</button></div>
  <div class="panel"><h3>Account</h3><div class="row"><button class="btn ghost" onclick="go('addresses')">Delivery addresses</button><button class="btn ghost" onclick="logout()">Sign out</button><button class="btn ghost" onclick="toast('For account deletion, contact support — your data is preserved for order records.')">Request account deletion</button></div></div>`;
}
async function vStore(idOrSlug){
  loadWishIds();
  let d; try{d=await api("/api/store/"+idOrSlug);}catch(e){$("#app").innerHTML=`<div class="err">${esc(e.message)}</div><button class="btn ghost" style="margin-top:10px" onclick="go('shop')">← Shop</button>`;return;}
  const s=d.seller||{}; const prods=d.products||[];
  $("#app").innerHTML=`
  ${s.banner_url?`<img src="${esc(s.banner_url)}" alt="" style="width:100%;height:170px;object-fit:cover;border-radius:18px;margin-bottom:14px">`:""}
  <div class="panel" style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap">
    ${s.logo_url?`<img src="${esc(s.logo_url)}" alt="" style="width:76px;height:76px;border-radius:16px;object-fit:cover">`:`<div style="font-size:44px">🏪</div>`}
    <div style="flex:1;min-width:220px"><h1 style="margin:0">${esc(s.store_name)}</h1><span class="badge">${esc(s.status||"")}</span>
    ${s.description?`<p>${esc(s.description)}</p>`:""}
    ${s.business_hours?`<p class="sellerline">🕐 Business hours: ${esc(s.business_hours)}</p>`:""}
    ${s.shipping_policy?`<p class="sellerline">🚚 Shipping: ${esc(s.shipping_policy)}</p>`:""}
    ${s.return_policy?`<p class="sellerline">↩️ Returns: ${esc(s.return_policy)}</p>`:""}</div>
    <button class="btn orange" onclick="state.supportSeller='${s.id}';go('support')">💬 Contact seller</button>
  </div>
  <div class="secthead"><h2>Products from this store</h2><span class="sellerline">${prods.length} product(s)</span></div>
  ${prods.length?`<div class="grid">${prods.map(card).join("")}</div>`:emptyState("🏪","No products yet","This store hasn't published any products yet.","Browse all products","go('shop')")}`;
}
