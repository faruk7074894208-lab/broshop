const $=s=>document.querySelector(s);
const state={user:JSON.parse(localStorage.getItem("bro_user")||"null"),token:localStorage.getItem("bro_token")||"",guest_id:localStorage.getItem("bro_guest")||("g"+Math.random().toString(36).slice(2)),cat:"",q:"",sort:"new",page:1,addresses:[],cart:[],quote:null,view:"home"};
localStorage.setItem("bro_guest",state.guest_id);
const fmtINR=n=>"₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:0});
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200);}
function apiPath(p){const i=p.indexOf("?");const b=i<0?p:p.slice(0,i);const qs=i<0?"":p.slice(i);const s=b.split("/").filter(Boolean);if(s[0]!=="api"||s.length<=2)return p;const r=s.slice(1);if(r[0]==="products"&&r.length===2)return "/api/product?id="+encodeURIComponent(r[1])+qs;if(r[0]==="orders"&&r.length===3)return "/api/orders-action?id="+encodeURIComponent(r[1])+"&act="+encodeURIComponent(r[2])+qs;if(r[0]==="addresses"&&r.length===2)return "/api/addresses-delete?id="+encodeURIComponent(r[1])+qs;if(r[0]==="seller"&&r[1]==="products"&&r.length===3)return "/api/seller-products?id="+encodeURIComponent(r[2])+qs;return "/api/"+r.join("-")+qs;}
async function api(path,opts={}){
  path=apiPath(path);
  const r=await fetch(path,{method:opts.method||"GET",headers:{"content-type":"application/json",...(state.token?{authorization:"Bearer "+state.token}:{}),"x-guest-id":state.guest_id},body:opts.body?JSON.stringify(opts.body):undefined});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.error||"Something went wrong ("+r.status+")."); return j;
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function syncNav(){
  $("#navAccount").textContent=state.user?("Hi, "+(state.user.name||state.user.email).split(" ")[0]):"Sign in";
  $("#navAdmin").classList.toggle("hidden",!(state.user&&state.user.role==="admin"));
  $("#navSeller").classList.toggle("hidden",!(state.user&&(state.user.role==="seller"||state.user.role==="admin")));
}
async function loadCats(){
  const cats=await api("/api/categories").catch(()=>[]);
  $("#cats").innerHTML=`<button class="${!state.cat?"on":""}" onclick="setCat('')">All</button>`+cats.map(c=>`<button class="${state.cat===c.slug?"on":""}" onclick="setCat('${c.slug}')">${esc(c.name)}</button>`).join("");
}
function setCat(c){state.cat=c;state.page=1;loadCats();go(state.view==="home"?"shop":state.view);}
function applySearch(){state.q=$("#q").value.trim();state.page=1;go("shop");}
async function refreshCartCount(){try{const c=await api("/api/cart?guest_id="+state.guest_id);state.cart=c.items||[];$("#cartCount").textContent=state.cart.reduce((a,i)=>a+i.qty,0);}catch(e){}}
function go(view,arg){
  state.view=view; const app=$("#app"); app.focus({preventScroll:true}); window.scrollTo({top:0});
  ({home:vHome,shop:vShop,product:()=>vProduct(arg),cart:vCart,checkout:vCheckout,auth:vAuth,account:vAccount,orders:vOrders,seller:vSeller,"seller-apply":vSellerApply,admin:vAdmin}[view]||vHome)();
}
function card(p){
  const off=p.compare_at&&p.compare_at>p.price?Math.round((1-p.price/p.compare_at)*100):0;
  return `<article class="card"><img src="${esc(p.image||"")}" alt="${esc(p.title)}" loading="lazy">
  <div class="b"><span class="tag">${esc(p.category||"")}</span> ${p.seller_name?`<span class="tag">${esc(p.seller_name)}</span>`:`<span class="tag">BRO SHOP</span>`}
  <h3>${esc(p.title)}</h3><div class="price">${fmtINR(p.price)} ${p.compare_at?`<span class="old">${fmtINR(p.compare_at)}</span> <span class="off">${off}% off</span>`:""}</div>
  <p>${p.stock>0?`<span class="badge">${p.stock} in stock</span>`:`<span class="badge" style="background:#ffe9e9;color:#b00020">Out of stock</span>`} ${p.rating?`★ ${p.rating} (${p.review_count||0})`:""}</p>
  <div class="row"><button class="btn ghost" onclick="go('product','${p.id}')">View</button>
  <button class="btn" ${p.stock<=0?"disabled":""} onclick="addToCart('${p.id}')">Add to bag</button></div></div></article>`;
}
async function addToCart(id,qty=1){try{await api("/api/cart/add",{method:"POST",body:{product_id:id,qty,guest_id:state.guest_id}});await refreshCartCount();toast("Added to bag.");}catch(e){toast(e.message);}}
async function vHome(){
  const [prods,cats]=await Promise.all([api("/api/products?per=8").catch(()=>({items:[]})),api("/api/categories").catch(()=>[])]);
  $("#app").innerHTML=`
  <section class="hero"><div><h1>Discover more.<br>Shop better.</h1><p>India's friendly marketplace for fashion, electronics, home and everyday essentials — from BRO SHOP and trusted Indian sellers. Pay online or cash on delivery.</p>
  <div class="row"><button class="cta" onclick="go('shop')">Start shopping</button><button class="btn ghost" onclick="go('seller-apply')">Sell on BRO SHOP</button></div>
  <div class="stats"><div><b>8+</b><br>categories</div><div><b>₹499+</b><br>free shipping</div><div><b>COD</b><br>cash on delivery</div></div></div>
  <img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1000&q=80&auto=format&fit=crop" alt="BRO SHOP store" style="width:100%;border-radius:14px;object-fit:cover"></section>
  <h2>Shop by category</h2><div class="row">${cats.map(c=>`<button class="btn ghost" onclick="setCat('${c.slug}')">${esc(c.name)}</button>`).join("")}</div>
  <h2>Trending now</h2><div class="grid">${(prods.items||[]).map(card).join("")||"<p>No products yet.</p>"}</div>`;
}
async function vShop(){
  const qs=new URLSearchParams({page:state.page,per:24,sort:state.sort}); if(state.cat)qs.set("category",state.cat); if(state.q)qs.set("q",state.q);
  const d=await api("/api/products?"+qs).catch(e=>({items:[],error:e.message}));
  $("#app").innerHTML=`<h1>${esc(state.q?('Results for “'+state.q+'”'):(state.cat||"All products"))}</h1>
  <div class="filters"><label>Sort <select onchange="state.sort=this.value;go('shop')">${[["new","Newest"],["price_asc","Price: low to high"],["price_desc","Price: high to low"]].map(([v,t])=>`<option value="${v}" ${state.sort===v?"selected":""}>${t}</option>`).join("")}</select></label>
  <span>${d.total||0} products</span>${state.q?`<button class="btn ghost" onclick="state.q='';$('#q').value='';go('shop')">Clear search</button>`:""}</div>
  ${d.error?`<div class="err">${esc(d.error)}</div>`:`<div class="grid">${d.items.map(card).join("")||"<p>No products match. Try clearing filters.</p>"}</div>`}
  <div class="row" style="margin-top:20px"><button class="btn ghost" ${state.page<=1?"disabled":""} onclick="state.page--;go('shop')">Previous</button><span>Page ${state.page}</span><button class="btn ghost" ${!d.has_more?"disabled":""} onclick="state.page++;go('shop')">Next</button></div>`;
}
async function vProduct(id){
  let p; try{p=await api("/api/products/"+id);}catch(e){$("#app").innerHTML=`<div class="err">${esc(e.message)}</div>`;return;}
  const off=p.compare_at&&p.compare_at>p.price?Math.round((1-p.price/p.compare_at)*100):0;
  $("#app").innerHTML=`<button class="btn ghost" onclick="go('shop')">← Back to shop</button>
  <div class="detail" style="margin-top:16px"><div><img id="pdMain" src="${esc((p.images&&p.images[0]&&p.images[0].url)||"")}" alt="${esc(p.title)}">${(p.images||[]).length>1?`<div class="row" style="margin-top:10px">${p.images.map(i=>`<img src="${esc(i.url)}" style="width:80px;height:80px;cursor:pointer" alt="" onclick="document.querySelector('#pdMain').src='${esc(i.url)}'">`).join("")}</div>`:""}</div>
  <div><span class="tag">${esc(p.category||"")}</span> ${p.seller_name?`<span class="tag">Sold by ${esc(p.seller_name)}</span>`:`<span class="tag">Sold by BRO SHOP</span>`}
  <h1>${esc(p.title)}</h1><div class="price" style="font-size:26px">${fmtINR(p.price)} ${p.compare_at?`<span class="old">${fmtINR(p.compare_at)}</span> <span class="off">${off}% off</span>`:""}</div>
  <p>${esc(p.description||"")}</p><p>${p.stock>0?`<span class="badge">${p.stock} in stock — order soon</span>`:`<span class="badge" style="background:#ffe9e9;color:#b00020">Out of stock</span>`} · SKU ${esc(p.sku||"")}</p>
  <label>Quantity <input id="qty" type="number" min="1" max="${p.stock}" value="1" style="width:90px"></label>
  <div class="row"><button class="btn" ${p.stock<=0?"disabled":""} onclick="addToCart('${p.id}',+document.querySelector('#qty').value)">Add to bag</button>
  <button class="btn green" ${p.stock<=0?"disabled":""} onclick="buyNow('${p.id}')">Buy now</button>
  <button class="btn ghost" onclick="toggleWish('${p.id}')">♥ Wishlist</button></div>
  <p style="color:var(--muted)">Free shipping over ₹499 · Cash on Delivery available · Easy returns*</p>
  <h3>Reviews</h3>${(p.reviews||[]).map(r=>`<div class="panel"><b>${"★".repeat(r.rating)}</b> by ${esc(r.user_name||"Customer")}<p>${esc(r.text||"")}</p></div>`).join("")||"<p>No reviews yet.</p>"}
  ${state.user?`<div class="panel"><h4>Write a review</h4><label>Rating (1–5) <input id="rvRating" type="number" min="1" max="5" value="5" style="width:70px"></label><label>Review <textarea id="rvText" rows="3" style="width:100%"></textarea></label><button class="btn" onclick="submitReview('${p.id}')">Post review</button></div>`:`<p><a href="#" onclick="go('auth');return false">Sign in</a> to review a purchased product.</p>`}
  </div></div>`;
}
async function buyNow(id){await addToCart(id,+($('#qty')?.value||1));go(state.user?"checkout":"auth");}
async function toggleWish(id){try{await api("/api/wishlist/toggle",{method:"POST",body:{product_id:id}});toast("Wishlist updated.");}catch(e){toast(state.user?e.message:"Sign in to use your wishlist.");}}
async function submitReview(pid){try{await api("/api/reviews",{method:"POST",body:{product_id:pid,rating:+$("#rvRating").value,text:$("#rvText").value}});toast("Review posted.");go("product",pid);}catch(e){toast(e.message);}}
async function vCart(){
  const c=await api("/api/cart?guest_id="+state.guest_id).catch(()=>({items:[],subtotal:0})); state.cart=c.items;
  $("#app").innerHTML=`<h1>Your bag</h1>${c.items.length?`
  <div class="panel"><table><tr><th>Item</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr>
  ${c.items.map(i=>`<tr><td><img src="${esc(i.image||"")}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px;vertical-align:middle"> ${esc(i.title)}</td><td>${fmtINR(i.price)}</td><td><input type="number" min="1" max="${i.stock}" value="${i.qty}" style="width:64px" onchange="addToCart('${i.product_id}',+this.value)"></td><td>${fmtINR(i.price*i.qty)}</td><td><button class="btn ghost" onclick="removeCart('${i.product_id}')">Remove</button></td></tr>`).join("")}</table>
  <div class="row space"><span>Subtotal</span><b>${fmtINR(c.subtotal)}</b></div><p style="color:var(--muted)">Shipping & discount calculated at checkout. Free over ₹499.</p>
  <button class="btn green" onclick="go('${state.user?"checkout":"auth"}')">${state.user?"Checkout":"Sign in to checkout"}</button></div>`
  :`<div class="panel"><p>Your bag is empty.</p><button class="btn" onclick="go('shop')">Browse products</button></div>`}`;
}
async function removeCart(pid){await api("/api/cart/remove",{method:"POST",body:{product_id:pid,guest_id:state.guest_id}});await refreshCartCount();go("cart");}
async function vCheckout(){
  if(!state.user) return vAuth();
  state.addresses=await api("/api/addresses").catch(()=>[]);
  $("#app").innerHTML=`<h1>Checkout</h1><div id="coError"></div>
  <div class="panel"><h3>1. Delivery address</h3>
  ${state.addresses.map(a=>`<label><input type="radio" name="addr" value="${a.id}" ${a.is_default?"checked":""}> ${esc(a.recipient)} — ${esc(a.line1)}, ${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}</label>`).join("")}
  <details><summary>Add a new address</summary>
  ${["recipient","phone","line1","line2","city","state","pin"].map(f=>`<label>${f==="pin"?"PIN code":f}<input id="addr_${f}" style="width:100%"></label>`).join("")}
  <label><input type="checkbox" id="addr_default"> Set as default</label><button class="btn ghost" onclick="saveAddress()">Save address</button></details></div>
  <div class="panel"><h3>2. Payment</h3>
  <label><input type="radio" name="pay" value="cod" checked> Cash on Delivery (pay at your door)</label>
  <label><input type="radio" name="pay" value="online"> Pay online securely (card/UPI via gateway webhook)</label>
  <label>Coupon <input id="coupon" placeholder="Try WELCOME10"> <button class="btn ghost" onclick="quote()">Apply</button></label>
  <div id="quoteBox"><p>Review your order, then place it. Prices, stock and totals are re-checked on the server.</p></div>
  <button class="btn green" id="placeBtn" onclick="placeOrder()">Place order</button></div>`;
  await quote();
}
async function saveAddress(){const b={};["recipient","phone","line1","line2","city","state","pin"].forEach(f=>b[f]=$("#addr_"+f).value);b.is_default=$("#addr_default").checked;
  try{await api("/api/addresses",{method:"POST",body:b});toast("Address saved.");vCheckout();}catch(e){toast(e.message);}}
async function quote(){
  const addrId=document.querySelector('input[name=addr]:checked')?.value||"";
  const addr=state.addresses.find(a=>a.id===addrId);
  const method=document.querySelector('input[name=pay]:checked')?.value||"cod";
  try{const q=await api("/api/checkout/quote",{method:"POST",body:{guest_id:state.guest_id,coupon:$("#coupon")?.value||"",payment_method:method,pin:addr?.pin||""}});
    state.quote=q;
    $("#quoteBox").innerHTML=`<table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${q.items.map(i=>`<tr><td>${esc(i.title)}</td><td>${i.qty}</td><td>${fmtINR(i.price*i.qty)}</td></tr>`).join("")}
    <tr><td>Subtotal</td><td></td><td>${fmtINR(q.subtotal)}</td></tr>${q.discount?`<tr><td>Discount</td><td></td><td>−${fmtINR(q.discount)}</td></tr>`:""}
    <tr><td>Shipping</td><td></td><td>${q.shipping?fmtINR(q.shipping):"Free"}</td></tr>
    <tr><td><b>Total</b></td><td></td><td><b>${fmtINR(q.total)}</b></td></tr></table>
    ${method==="cod"?`<p>${q.cod_eligible?'<span class="badge">Cash on Delivery available</span>':'<span class="badge" style="background:#ffe9e9;color:#b00020">COD not available for this PIN/total — choose online payment</span>'}</p>`:""}`;
  }catch(e){$("#quoteBox").innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}
document.addEventListener("change",e=>{if(e.target.name==="pay"||e.target.name==="addr")quote();});
async function placeOrder(){
  const addrId=document.querySelector('input[name=addr]:checked')?.value;
  if(!addrId&&!state.addresses.length){toast("Add a delivery address first.");return;}
  const method=document.querySelector('input[name=pay]:checked').value;
  $("#placeBtn").disabled=true;
  try{const o=await api("/api/checkout",{method:"POST",body:{guest_id:state.guest_id,address_id:addrId,payment_method:method,coupon:$("#coupon")?.value||"",idempotency_key:"web-"+Date.now()}});
    toast("Order placed: "+o.order_number); await refreshCartCount(); go("orders");
    if(o.payment_method==="online") setTimeout(()=>toast("Online order created — open Orders and use 'Simulate successful payment' (sandbox) or complete gateway payment."),400);
  }catch(e){$("#coError").innerHTML=`<div class="err">${esc(e.message)}</div>`;$("#placeBtn").disabled=false;}
}
async function vAuth(){
  $("#app").innerHTML=`<h1>Welcome to BRO SHOP</h1><div class="detail">
  <form class="panel" onsubmit="doLogin(event)"><h3>Sign in</h3><label>Email<input id="li_email" type="email" required style="width:100%"></label><label>Password<input id="li_pass" type="password" required style="width:100%"></label><button id="loginBtn" class="btn green" style="margin-top:12px">Sign in</button>
  <p>Demo: customer@broshop.in / customer123</p></form>
  <form class="panel" onsubmit="doSignup(event)"><h3>Create account</h3><label>Name<input id="su_name" style="width:100%"></label><label>Email<input id="su_email" type="email" required style="width:100%"></label><label>Phone<input id="su_phone" style="width:100%"></label><label>Password (6+ chars)<input id="su_pass" type="password" required style="width:100%"></label><button class="btn" style="margin-top:12px">Create account</button></form></div>
  <div class="panel"><h3>Forgot password?</h3><div class="row"><input id="rs_email" type="email" placeholder="Email" style="flex:1"><button class="btn ghost" onclick="doReset()">Reset password</button></div><p style="color:var(--muted)">Production email delivery uses EMAIL_* env vars; never reveals whether an account exists.</p></div>`;
}
async function doLogin(e){e.preventDefault();try{const r=await api("/api/auth/login",{method:"POST",body:{email:$("#li_email").value,password:$("#li_pass").value}});setSession(r);toast("Welcome back, "+(r.user.name||"")+"!");go(state.user.role==="admin"?"admin":"home");}catch(err){toast(err.message);}}
async function doSignup(e){e.preventDefault();try{const r=await api("/api/auth/signup",{method:"POST",body:{name:$("#su_name").value,email:$("#su_email").value,phone:$("#su_phone").value,password:$("#su_pass").value,guest_id:state.guest_id}});setSession(r);toast("Account created. Your bag was kept.");go("home");}catch(err){toast(err.message);}}
async function doReset(){try{const r=await api("/api/auth/reset",{method:"POST",body:{email:$("#rs_email").value}});toast(r.message);}catch(e){toast(e.message);}}
function setSession(r){state.user=r.user;state.token=r.token;localStorage.setItem("bro_user",JSON.stringify(r.user));localStorage.setItem("bro_token",r.token);syncNav();}
async function logout(){await api("/api/auth/logout",{method:"POST",body:{}}).catch(()=>{});state.user=null;state.token="";localStorage.removeItem("bro_user");localStorage.removeItem("bro_token");syncNav();toast("Signed out.");go("home");}
async function vAccount(){
  if(!state.user) return vAuth();
  state.addresses=await api("/api/addresses").catch(()=>[]);
  const wish=await api("/api/wishlist").catch(()=>[]);
  $("#app").innerHTML=`<h1>My account</h1><div class="panel"><h3>Profile</h3>
  <label>Name<input id="pf_name" value="${esc(state.user.name||"")}" style="width:100%"></label><label>Phone<input id="pf_phone" value="${esc(state.user.phone||"")}" style="width:100%"></label>
  <p>Email: ${esc(state.user.email)} · Role: <span class="badge">${esc(state.user.role)}</span></p>
  <button class="btn" onclick="saveProfile()">Save profile</button> <button class="btn ghost" onclick="logout()">Sign out</button></div>
  <div class="panel"><h3>Addresses</h3>${state.addresses.map(a=>`<p>${esc(a.recipient)} · ${esc(a.line1)}, ${esc(a.city)} ${esc(a.state)} — ${esc(a.pin)} ${a.is_default?'<span class="badge">Default</span>':""} <button class="btn ghost" onclick="delAddr('${a.id}')">Delete</button></p>`).join("")||"<p>No addresses yet.</p>"}
  <details><summary>Add address</summary>${["recipient","phone","line1","line2","city","state","pin"].map(f=>`<label>${f}<input id="ad_${f}" style="width:100%"></label>`).join("")}<button class="btn ghost" onclick="saveAddr2()">Save</button></details></div>
  <h2>Wishlist</h2><div class="grid">${(wish||[]).map(card).join("")||"<p>Nothing saved yet.</p>"}</div>`;
}
async function saveProfile(){try{const r=await api("/api/profile",{method:"POST",body:{name:$("#pf_name").value,phone:$("#pf_phone").value}});state.user=r.user;localStorage.setItem("bro_user",JSON.stringify(r.user));syncNav();toast("Profile saved.");}catch(e){toast(e.message);}}
async function saveAddr2(){const b={};["recipient","phone","line1","line2","city","state","pin"].forEach(f=>b[f]=$("#ad_"+f).value);await api("/api/addresses",{method:"POST",body:b});vAccount();}
async function delAddr(id){await api("/api/addresses/"+id,{method:"DELETE"});vAccount();}
async function vOrders(){
  if(!state.user) return vAuth();
  const orders=await api("/api/orders").catch(e=>[]);
  $("#app").innerHTML=`<h1>My orders</h1>${orders.length?orders.map(o=>`<div class="panel"><div class="row space"><b>${esc(o.order_number)}</b><span class="badge">${esc(o.status)}</span></div>
  <p>${new Date(o.created_at).toLocaleString("en-IN")} · ${esc(o.payment_method==="cod"?"Cash on Delivery":"Online payment")} · Total <b>${fmtINR(o.total)}</b></p>
  <table>${(o.items||[]).map(i=>`<tr><td>${esc(i.title)}</td><td>×${i.qty}</td><td>${fmtINR(i.price*i.qty)}</td><td><span class="badge">${esc(i.status)}</span></td></tr>`).join("")}</table>
  <div class="row" style="margin-top:10px">
  ${o.status==="awaiting_payment"?`<button class="btn green" onclick="simulatePay('${o.id}')">Simulate successful payment (sandbox)</button>`:""}
  ${["cod_placed","paid","awaiting_payment"].includes(o.status)?`<button class="btn ghost" onclick="orderAction('${o.id}','cancel')">Cancel order</button>`:""}
  ${["paid","delivered","shipped"].includes(o.status)?`<button class="btn ghost" onclick="orderAction('${o.id}','return')">Request return</button>`:""}
  </div></div>`).join(""):`<div class="panel"><p>No orders yet.</p><button class="btn" onclick="go('shop')">Shop now</button></div>`}`;
}
async function simulatePay(id){try{const r=await api("/api/orders/"+id+"/simulate-pay",{method:"POST",body:{}});toast(r.status==="paid"?"Payment verified — order paid!":"Payment attempted: "+(r.error||r.status));vOrders();}catch(e){toast(e.message);}}
async function orderAction(id,act){if(!confirm("Confirm "+act+" for this order?"))return;try{const r=await api("/api/orders/"+id+"/"+act,{method:"POST",body:{}});toast(r.status);vOrders();}catch(e){toast(e.message);}}
async function vSellerApply(){
  if(!state.user) return vAuth();
  $("#app").innerHTML=`<h1>Sell on BRO SHOP</h1><div class="panel"><p>Apply to open your store. An admin reviews every application — you can list products only after approval.</p>
  <form onsubmit="submitApply(event)">${[["store_name","Store name"],["contact","Contact name"],["phone","Phone"],["email","Business email"],["gstin","GSTIN (optional)"],["address","Store address"]].map(([f,t])=>`<label>${t}<input id="ap_${f}" style="width:100%" ${f==="store_name"?"required":""}></label>`).join("")}
  <button class="btn green" style="margin-top:12px">Submit application</button></form></div>`;
}
async function submitApply(e){e.preventDefault();const b={};["store_name","contact","phone","email","gstin","address"].forEach(f=>b[f]=$("#ap_"+f).value);
  try{await api("/api/seller/apply",{method:"POST",body:b});toast("Application submitted for review.");go("account");}catch(err){toast(err.message);}}
async function vSeller(){
  if(!state.user) return vAuth();
  setTimeout(()=>{$("#sp_files")?.addEventListener("change",previewPhotos);previewPhotos();},0);
  const meR=await api("/api/seller/me").catch(()=>({seller:null}));
  if(!meR.seller && state.user.role!=="admin"){$("#app").innerHTML=`<div class="panel"><h1>Seller centre</h1><p>Your seller application is pending or not yet submitted.</p><button class="btn" onclick="go('seller-apply')">Apply to sell</button></div>`;return;}
  const products=await api("/api/seller/products").catch(()=>[]); const orders=await api("/api/seller/orders").catch(()=>[]);
  $("#app").innerHTML=`<h1>Seller centre — ${esc(meR.seller?meR.seller.store_name:"BRO SHOP (admin)")}</h1>
  <div class="panel"><h3>Add / manage product</h3>
  <form onsubmit="saveSellerProduct(event)"><label>Title<input id="sp_title" required style="width:100%"></label>
  <label>Description<textarea id="sp_desc" rows="2" style="width:100%"></textarea></label>
  <div class="row"><label>Price ₹<input id="sp_price" type="number" min="0" required></label><label>Compare-at ₹<input id="sp_cmp" type="number" min="0"></label><label>Stock<input id="sp_stock" type="number" min="0" value="10"></label>
  <label>Status<select id="sp_status"><option value="draft">Draft</option><option value="published">Published</option></select></label></div>
  <label>Product photos — pick minimum 3 to maximum 12 photos from your phone/computer (no link needed):<input type="file" accept="image/*" id="sp_files" multiple></label>
  <div id="sp_preview" class="row" style="margin:8px 0"></div>
  <button class="btn">Create product</button></form></div>
  <div class="panel"><h3>Your products</h3><table><tr><th>Title</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr>
  ${products.map(p=>`<tr><td>${esc(p.title)}</td><td>${fmtINR(p.price)}</td><td>${p.stock}</td><td><span class="badge">${esc(p.status)}</span></td><td><button class="btn ghost" onclick="editProduct('${p.id}','${esc(p.title)}',${p.price},${p.stock},'${esc(p.status)}')">Edit stock/price</button></td></tr>`).join("")}</table></div>
  <div class="panel"><h3>Seller order items</h3><table><tr><th>Order</th><th>Item</th><th>Qty</th><th>Status</th><th>Date</th></tr>
  ${orders.map(o=>`<tr><td>${esc(o.order_number)}</td><td>${esc(o.title)}</td><td>${o.qty}</td><td><span class="badge">${esc(o.order_status)}</span></td><td>${new Date(o.created_at).toLocaleDateString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='5'>No seller orders yet.</td></tr>"}</table></div>`;
}
function compressImage(file){return new Promise((res,rej)=>{const img=new Image();const url=URL.createObjectURL(file);img.onload=()=>{const max=1200;const sc=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);res(c.toDataURL("image/jpeg",0.82).split(",")[1]);};img.onerror=rej;img.src=url;});}
async function uploadProductPhotos(){
  const files=[...($("#sp_files")?.files||[])];
  if(files.length<3) throw new Error("Please select at least 3 photos for this product.");
  if(files.length>12) throw new Error("Maximum 12 photos allowed per product. Please remove extra photos.");
  const urls=[];
  for(let i=0;i<files.length;i++){toast("Uploading photo "+(i+1)+" of "+files.length+"…");const data=await compressImage(files[i]);const r=await api("/api/images/upload",{method:"POST",body:{filename:files[i].name.replace(/\.[^.]+$/,"")+".jpg",data_base64:data}});urls.push(r.url);}
  return urls;
}
function previewPhotos(){const box=$("#sp_preview");if(!box)return;const files=[...($("#sp_files")?.files||[])];box.innerHTML=files.slice(0,12).map(f=>{const u=URL.createObjectURL(f);return `<img src="${u}" style="width:80px;height:80px;object-fit:cover;border-radius:8px" alt="">`;}).join("")+(files.length?`<span style="align-self:center">${files.length} photo(s) selected — ${files.length<3?"need at least 3 more":files.length>12?"too many! max 12":"OK, will save automatically with the product"}</span>`:"");}
async function saveSellerProduct(e){e.preventDefault();try{toast("Uploading photos…");const urls=await uploadProductPhotos();const r=await api("/api/seller/products",{method:"POST",body:{title:$("#sp_title").value,description:$("#sp_desc").value,price:+$("#sp_price").value,compare_at:+$("#sp_cmp").value||+$("#sp_price").value,stock:+$("#sp_stock").value,status:$("#sp_status").value,image_urls:urls}});toast("Product created ("+(r.slug||"")+"). Photos saved automatically.");vSeller();}catch(err){toast(err.message);}}
async function editProduct(id,title,price,stock,status){const np=prompt("New price for "+title,price);if(np===null)return;const ns=prompt("New stock",stock);if(ns===null)return;
  try{await api("/api/seller/products/"+id,{method:"POST",body:{title,price:+np,stock:+ns,status}});toast("Updated.");vSeller();}catch(e){toast(e.message);}}
async function vAdmin(){
  if(!state.user||state.user.role!=="admin"){$("#app").innerHTML=`<div class="err">Admin access required. Sign in with an admin account.</div>`;return;}
  const [stats,apps,orders,payments,audit]=await Promise.all(["stats","applications","orders","payments","audit"].map(x=>api("/api/admin/"+x).catch(()=>x==="stats"?{}:[])));
  $("#app").innerHTML=`<h1>Admin</h1>
  <div class="row">${[["Users",stats.users],["Products",stats.products],["Orders",stats.orders],["Approved sellers",stats.sellers],["Pending applications",stats.pending_apps],["Revenue (paid) ₹",stats.revenue_k]].map(([t,v])=>`<div class="panel" style="min-width:150px"><b style="font-size:24px">${v??0}</b><br>${t}</div>`).join("")}</div>
  <div class="panel"><h3>Seller applications</h3><table><tr><th>Store</th><th>Contact</th><th>Status</th><th>Action</th></tr>
  ${apps.map(a=>`<tr><td>${esc(a.store_name)}</td><td>${esc(a.contact)} · ${esc(a.email||"")} · ${esc(a.phone||"")}</td><td><span class="badge">${esc(a.status)}</span></td><td>${a.status==="pending"?`<button class="btn green" onclick="adminAct('applications/approve','${a.id}')">Approve</button> <button class="btn ghost" onclick="adminAct('applications/reject','${a.id}')">Reject</button>`:""}</td></tr>`).join("")||"<tr><td colspan='4'>No applications.</td></tr>"}</table></div>
  <div class="panel"><h3>Orders</h3><table><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Change (audited)</th></tr>
  ${orders.map(o=>`<tr><td>${esc(o.order_number)}</td><td>${esc(o.customer_email||"")}</td><td>${fmtINR(o.total)}</td><td><span class="badge">${esc(o.status)}</span></td><td><select onchange="adminOrderStatus('${o.id}',this.value)">${["cod_placed","awaiting_payment","paid","shipped","delivered","cancelled","return_requested"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</table></div>
  <div class="panel"><h3>Payments & webhooks</h3><table><tr><th>Provider</th><th>Amount</th><th>Status</th><th>Order ref</th></tr>
  ${payments.map(p=>`<tr><td>${esc(p.provider)}</td><td>${fmtINR(p.amount)}</td><td><span class="badge">${esc(p.status)}</span></td><td>${esc(p.provider_order_id||"")}</td></tr>`).join("")||"<tr><td colspan='4'>No payments yet.</td></tr>"}</table></div>
  <div class="panel"><h3>Settings</h3><div class="row">
  <label>Free shipping above ₹<input id="set_free" type="number" value="499"></label><label>Shipping fee ₹<input id="set_ship" type="number" value="49"></label>
  <label>COD max ₹<input id="set_cod" type="number" value="50000"></label><label>Seller commission %<input id="set_comm" type="number" value="10"></label></div>
  <button class="btn" onclick="saveSettings()">Save settings</button></div>
  <div class="panel"><h3>Audit log</h3>${audit.map(a=>`<p style="font-size:13px">${new Date(a.created_at).toLocaleString("en-IN")} · <b>${esc(a.action)}</b> · ${esc(a.entity)} ${esc(a.entity_id||"")} · by ${esc(a.actor||"")}</p>`).join("")||"<p>No audit entries yet.</p>"}</div>`;
}
async function adminAct(path,id){try{await api("/api/admin/"+path,{method:"POST",body:{id}});toast("Done.");vAdmin();}catch(e){toast(e.message);}}
async function adminOrderStatus(id,status){try{await api("/api/admin/orders/status",{method:"POST",body:{order_id:id,status,reason:"admin panel"}});toast("Order → "+status);vAdmin();}catch(e){toast(e.message);}}
async function saveSettings(){try{await api("/api/admin/settings",{method:"POST",body:{free_shipping_above:$("#set_free").value,shipping_fee:$("#set_ship").value,cod_max:$("#set_cod").value,seller_commission_pct:$("#set_comm").value}});toast("Settings saved.");}catch(e){toast(e.message);}}

// URL state (PRD: preserve search/filter in URL)
function syncUrl(){const u=new URLSearchParams();if(state.view) u.set("view",state.view);if(state.cat)u.set("category",state.cat);if(state.q)u.set("q",state.q);if(state.sort!=="new")u.set("sort",state.sort);history.replaceState(null,"","?"+u);}
const _go=go; go=function(v,a){_go(v,a);syncUrl();};
(async()=>{const u=new URLSearchParams(location.search);state.cat=u.get("category")||"";state.q=u.get("q")||"";state.sort=u.get("sort")||"new";$("#q").value=state.q;
  syncNav(); await loadCats(); await refreshCartCount();
  if(state.token){try{const me=await api("/api/auth/me"); if(me.user){state.user=me.user;localStorage.setItem("bro_user",JSON.stringify(me.user));syncNav();}}catch(e){}}
  go(u.get("view")||"home");})();
