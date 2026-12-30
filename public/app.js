const $=s=>document.querySelector(s);
const state={user:JSON.parse(localStorage.getItem("bro_user")||"null"),token:localStorage.getItem("bro_token")||"",guest_id:localStorage.getItem("bro_guest")||("g"+Math.random().toString(36).slice(2)),cat:"",q:"",sort:"new",page:1,addresses:[],cart:[],quote:null,view:"home"};
localStorage.setItem("bro_guest",state.guest_id);
const fmtINR=n=>"₹"+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:0});
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200);}
function apiPath(p){const i=p.indexOf("?");const b=i<0?p:p.slice(0,i);const qs=i<0?"":p.slice(i);const s=b.split("/").filter(Boolean);if(s[0]!=="api"||s.length<=2)return p;const r=s.slice(1);if(r[0]==="products"&&r.length===2)return "/api/product?id="+encodeURIComponent(r[1])+qs;if(r[0]==="orders"&&r.length===3)return "/api/orders-action?id="+encodeURIComponent(r[1])+"&act="+encodeURIComponent(r[2])+qs;if(r[0]==="addresses"&&r.length===2)return "/api/addresses-delete?id="+encodeURIComponent(r[1])+qs;if(r[0]==="seller"&&r[1]==="products"&&r.length===3)return "/api/seller-products?id="+encodeURIComponent(r[2])+qs;if(r[0]==="seller"&&r[1]==="products"&&r.length===4)return "/api/seller-products?id="+encodeURIComponent(r[2])+"&act="+encodeURIComponent(r[3])+qs;if(r[0]==="seller"&&r.length===3&&["shipments","returns","coupons","reviews","staff","tickets"].includes(r[1]))return "/api/seller-"+r[1]+"?id="+encodeURIComponent(r[2])+(qs.startsWith("?")?"&"+qs.slice(1):qs);return "/api/"+r.join("-")+qs;}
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
    ${(d.items||[]).map(p=>`<tr class="${p.stock<=0?"":p.stock<=(p.min_stock_alert||5)?"":""}"><td>${esc(p.title)} ${p.stock<=0?'<span class="badge" style="background:#ffe9e9;color:#b00020">OUT</span>':p.stock<=(p.min_stock_alert||5)?'<span class="badge">LOW</span>':""}</td><td>${esc(p.sku||"")}</td><td>${esc(p.barcode||"")}</td>
    <td><input id="stock_${p.id}" type="number" value="${p.stock}" style="width:70px"></td><td>${p.reserved||0}</td><td>${p.min_stock_alert||5}</td>
    <td><button class="btn ghost" onclick="adjustStock('${p.id}',1)">+1day</button></td><td><button class="btn" onclick="setStock('${p.id}')">Set stock</button></td></tr>`).join("")||"<tr><td colspan='8'>No products yet.</td></tr>"}</table></div>
    <div class="panel"><h3>Stock history</h3><table><tr><th>Product</th><th>Change</th><th>Reason</th><th>When</th></tr>${(d.history||[]).map(h=>`<tr><td>${esc(h.product_id||"").slice(0,8)}…</td><td>${h.change_qty>0?"+":""}${h.change_qty}</td><td>${esc(h.reason||"")}</td><td>${new Date(h.created_at).toLocaleString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='4'>No stock movements yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="orders"){
    const qs=[]; if(spStatusF) qs.push("status="+encodeURIComponent(spStatusF)); if(spSearch) qs.push("q="+encodeURIComponent(spSearch));
    const orders=await api("/api/seller/orders"+(qs.length?"?"+qs.join("&"):"")).catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Orders from my store only</h3>
    <div class="row"><input id="sp_osearch" placeholder="Search order # or product…" value="${esc(spSearch)}" style="flex:1">
    <select id="sp_ofilter"><option value="">All statuses</option>${FULFIL_STATES.map(s=>`<option ${spStatusF===s?"selected":""} value="${s}">${s.replace(/_/g," ")}</option>`).join("")}</select>
    <button class="btn" onclick="applyOrderFilter()">Filter</button></div>
    <table style="margin-top:12px"><tr><th>Order</th><th>Product</th><th>Qty</th><th>Value</th><th>Commission</th><th>You earn</th><th>Payment</th><th>Status</th><th>Tracking</th><th>Actions</th></tr>
    ${orders.map(o=>`<tr><td>${esc(o.order_number)}<br><small>${new Date(o.created_at).toLocaleDateString("en-IN")}</small></td><td>${esc(o.title)}</td><td>${o.qty}</td><td>${fmtINR(o.gross)}</td><td>${fmtINR(o.commission)}</td><td><b>${fmtINR(o.gross-o.commission)}</b></td><td>${esc(o.payment_method||"")}<br><small>${esc(o.order_status||"")}</small></td>
    <td><span class="badge">${esc(o.fulfillment_status||"placed")}</span></td>
    <td>${esc(o.carrier||"")}${o.tracking_number?(" · "+esc(o.tracking_number)):""}</td>
    <td style="white-space:nowrap"><select id="fs_${o.order_id}_${o.item_id}">${FULFIL_STATES.map(s=>`<option ${o.fulfillment_status===s?"selected":""} value="${s}">${s.replace(/_/g," ")}</option>`).join("")}</select><br>
    <input id="tr_${o.order_id}_${o.item_id}" placeholder="Tracking #" value="${esc(o.tracking_number||"")}"><br>
    <button class="btn" onclick="updateFulfillment('${o.order_id}','${o.item_id}')">Update</button>
    <button class="btn ghost" onclick="printInvoice('${o.order_id}')">Invoice</button>
    <button class="btn ghost" onclick="openMessages('${o.order_id}')">💬 Message</button></td></tr>`).join("")||"<tr><td colspan='10'>No orders yet.</td></tr>"}</table>
    <div id="sp_msgs"></div></div>`;
    return;
  }
  if(spTab==="earnings"){
    const e=await api("/api/seller/earnings").catch(()=>({earnings:[],payouts:[],totalEarning:0,totalCommission:0}));
    const store=await api("/api/seller/store").catch(()=>({seller:null}));
    const thr=store.seller?Number(store.seller.payout_threshold||500):500;
    $("#app").innerHTML=title+`
    <div class="row">${statCard("Total earnings",fmtINR(e.totalEarning))}${statCard("Marketplace commission (10%)",fmtINR(e.totalCommission))}${statCard("Payout threshold","₹"+thr)}</div>
    <div class="panel"><h3>Request payout</h3><p style="color:var(--muted)">Minimum payout ₹${thr}. Admin approves and pays to your verified bank account.</p>
    <div class="row"><label>Amount ₹<input id="po_amt" type="number" min="1"></label><label>Method<select id="po_method"><option value="bank_transfer">Bank transfer</option><option value="upi">UPI</option></select></label>
    <button class="btn green" onclick="requestPayout()">Request payout</button></div></div>
    <div class="panel"><h3>Earnings</h3><table><tr><th>Date</th><th>Product</th><th>Qty</th><th>Gross</th><th>Commission</th><th>You earn</th><th>Status</th></tr>
    ${(e.earnings||[]).map(r=>`<tr><td>${new Date(r.created_at).toLocaleDateString("en-IN")}</td><td>${esc(r.title)}</td><td>${r.qty}</td><td>${fmtINR(r.gross)}</td><td>${fmtINR(r.commission)}</td><td><b>${fmtINR(r.earning)}</b></td><td><span class="badge">${esc(r.status)}</span></td></tr>`).join("")||"<tr><td colspan='7'>No earnings yet.</td></tr>"}</table></div>
    <div class="panel"><h3>My payout requests</h3><table><tr><th>Amount</th><th>Method</th><th>Status</th><th>Requested</th></tr>${(e.payouts||[]).map(p=>`<tr><td>${fmtINR(p.amount)}</td><td>${esc(p.method||"")}</td><td><span class="badge">${esc(p.status)}</span></td><td>${new Date(p.created_at).toLocaleDateString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='4'>No payout requests yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="shipping"){
    const ships=await api("/api/seller/shipments").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Create shipment</h3><div class="row"><input id="sh_order" placeholder="Order ID (paste from Orders tab)"><input id="sh_carrier" placeholder="Carrier (Shiprocket/DTDC…)" value="Shiprocket"><input id="sh_track" placeholder="Tracking number"><button class="btn" onclick="createShipment()">Create shipment</button></div>
    <p style="color:var(--muted)">Tracking link auto-generates. Pickup scheduling & labels come from your courier partner (Shiprocket API can be connected later).</p></div>
    <div class="panel"><h3>Shipments</h3><table><tr><th>Order</th><th>Carrier</th><th>Tracking</th><th>Status</th><th>Cost</th><th>Update</th></tr>
    ${ships.map(sh=>`<tr><td>${esc(sh.order_number||sh.order_id||"")}</td><td>${esc(sh.carrier||"")}</td><td>${sh.tracking_url?`<a href="${esc(sh.tracking_url)}" target="_blank">${esc(sh.tracking_number||"track")}</a>`:esc(sh.tracking_number||"")}</td><td><span class="badge">${esc(sh.status)}</span></td><td>${fmtINR(sh.shipping_cost)}</td>
    <td><select id="shst_${sh.id}">${["pending","picked_up","in_transit","out_for_delivery","delivered","failed","returned"].map(s=>`<option ${sh.status===s?"selected":""} value="${s}">${s.replace(/_/g," ")}</option>`).join("")}</select> <button class="btn ghost" onclick="updateShipment('${sh.id}')">Save</button></td></tr>`).join("")||"<tr><td colspan='6'>No shipments yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="returns"){
    const rets=await api("/api/seller/returns").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Return requests for my items</h3><p style="color:var(--muted)">Approve → customer ships back → mark received (stock auto-restores) → refunded (refund record created). Escalate disputes from Admin panel.</p>
    <table><tr><th>Order</th><th>Reason</th><th>Refund</th><th>Status</th><th>Action</th></tr>
    ${rets.map(r=>`<tr><td>${esc(r.order_number||"")}</td><td>${esc(r.reason||"")}<br><small>${esc(r.seller_note||"")}</small></td><td>${fmtINR(r.refund_amount)}</td><td><span class="badge">${esc(r.status)}</span></td>
    <td><select id="retst_${r.id}">${["requested","approved","rejected","shipped_back","received","refund_pending","refunded","escalated"].map(s=>`<option ${r.status===s?"selected":""} value="${s}">${s.replace(/_/g," ")}</option>`).join("")}</select> <button class="btn" onclick="updateReturn('${r.id}')">Save</button></td></tr>`).join("")||"<tr><td colspan='5'>No return requests yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="marketing"){
    const coupons=await api("/api/seller/coupons").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Create coupon / offer</h3><div class="row"><input id="cp_code" placeholder="CODE e.g. FESTIVE20"><select id="cp_type"><option value="pct">% off</option><option value="value">₹ off</option></select>
    <input id="cp_val" type="number" placeholder="Value"><input id="cp_min" type="number" placeholder="Min order ₹"><input id="cp_max" type="number" placeholder="Max uses"><input id="cp_exp" type="date">
    <button class="btn green" onclick="createCoupon()">Create coupon</button></div><p style="color:var(--muted)">Coupons apply at checkout instantly (percentage/min-spend/usage limits enforced by server).</p></div>
    <div class="panel"><h3>Coupons (marketplace)</h3><table><tr><th>Code</th><th>Type</th><th>Value</th><th>Min</th><th>Used</th><th>Active</th><th></th></tr>
    ${coupons.map(c=>`<tr><td><b>${esc(c.code)}</b></td><td>${esc(c.offer_type)}</td><td>${c.pct?c.pct+"%":fmtINR(c.value)}</td><td>${fmtINR(c.min_spend)}</td><td>${c.used||0}${c.max_uses?"/"+c.max_uses:""}</td><td>${c.active?"Yes":"No"}</td><td><button class="btn ghost" onclick="toggleCoupon('${c.id}',${!c.active})">${c.active?"Deactivate":"Activate"}</button></td></tr>`).join("")||"<tr><td colspan='7'>No coupons yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="customers"){
    const custs=await api("/api/seller/customers").catch(()=>[]);
    $("#app").innerHTML=title+`<div class="panel"><h3>My customers (only people who bought from my store)</h3><table><tr><th>Name</th><th>Phone</th><th>City/State</th><th>Orders</th><th>Spent</th><th>Last order</th></tr>
    ${(custs||[]).map(c=>`<tr><td>${esc(c.name||c.user_id)}</td><td>${esc(c.phone||"")}</td><td>${esc(c.city||"")}, ${esc(c.state||"")} ${esc(c.pin||"")}</td><td>${c.orders}</td><td>${fmtINR(c.spent)}</td><td>${new Date(c.last_order_at).toLocaleDateString("en-IN")}</td></tr>`).join("")||"<tr><td colspan='6'>No customers yet.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="reviews"){
    const revs=await api("/api/seller/reviews").catch(()=>[]);
    $("#app").innerHTML=title+`<div class="panel"><h3>Reviews on my products</h3><p style="color:var(--muted)">You can reply publicly — reviews themselves cannot be edited or deleted.</p>
    ${(revs||[]).map(r=>`<div style="border-bottom:1px solid #eee;padding:10px 0"><b>${"★".repeat(r.rating||0)}</b> ${esc(r.product_title||"")} · ${new Date(r.created_at).toLocaleDateString("en-IN")}<br><p>${esc(r.text||"")}</p>${r.seller_reply?`<p style="color:#146c43"><b>Your reply:</b> ${esc(r.seller_reply)}</p>`:`<div class="row"><input id="rvrep_${r.id}" placeholder="Reply to this review…" style="flex:1"><button class="btn" onclick="replyReview('${r.id}')">Reply</button></div>`}</div>`).join("")||"<p>No reviews yet.</p>"}</div>`;
    return;
  }
  if(spTab==="reports"){
    const rep=await api("/api/seller/reports?days=30").catch(()=>({daily:[],products:[]}));
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Sales report — last 30 days</h3>${barChart((rep.daily||[]).map(d=>({date:d.date,revenue:d.revenue})))}
    <button class="btn" onclick="downloadReportCsv()">⬇ Download CSV report</button> <button class="btn ghost" onclick="window.print()">🖨 Print / PDF</button></div>
    <div class="panel"><h3>Product performance</h3><table><tr><th>Product</th><th>Qty sold</th><th>Revenue</th></tr>${(rep.products||[]).map(p=>`<tr><td>${esc(p.title)}</td><td>${p.qty}</td><td>${fmtINR(p.revenue)}</td></tr>`).join("")||"<tr><td colspan='3'>No sales in this period.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="staff"){
    const staff=await api("/api/seller/staff").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Add staff member</h3><div class="row"><input id="stf_name" placeholder="Name"><input id="stf_email" placeholder="Email">
    <select id="stf_role"><option value="manager">Store Manager</option><option value="product_manager">Product Manager</option><option value="order_manager">Order Manager</option><option value="inventory_manager">Inventory Manager</option><option value="finance_viewer">Finance Viewer</option><option value="support">Customer Support</option><option value="staff">Staff</option></select>
    <button class="btn" onclick="addStaff()">Add staff</button></div><p style="color:var(--muted)">Finance Viewer can see earnings only. Sensitive data (bank, passwords) stays owner-only.</p></div>
    <div class="panel"><h3>Staff</h3><table><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th></th></tr>
    ${(staff||[]).map(s=>`<tr><td>${esc(s.name||"")}</td><td>${esc(s.email)}</td><td>${esc(s.role)}</td><td>${s.active?"Yes":"No"}</td><td><button class="btn ghost" onclick="toggleStaff('${s.id}',${!s.active})">${s.active?"Deactivate":"Activate"}</button></td></tr>`).join("")||"<tr><td colspan='5'>No staff yet — you (owner) manage everything.</td></tr>"}</table></div>`;
    return;
  }
  if(spTab==="support"){
    const tickets=await api("/api/seller/tickets").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Create support ticket</h3><div class="row"><input id="tk_sub" placeholder="Subject" style="flex:1"><select id="tk_cat"><option value="general">General</option><option value="payout">Payout</option><option value="order">Order issue</option><option value="product">Product</option><option value="complaint">Complaint</option></select>
    <select id="tk_pri"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div>
    <textarea id="tk_body" rows="3" style="width:100%;margin-top:8px" placeholder="Describe your issue…"></textarea>
    <button class="btn green" onclick="createTicket()">Open ticket</button></div>
    <div class="panel"><h3>My tickets</h3>${tickets.map(t=>`<div style="border-bottom:1px solid #eee;padding:10px 0"><b>${esc(t.subject)}</b> <span class="badge">${esc(t.status)}</span> <span class="badge">${esc(t.priority)}</span><br><small>${esc(t.category)} · ${new Date(t.created_at).toLocaleString("en-IN")}</small>
    <div class="row" style="margin-top:6px"><input id="tkrep_${t.id}" placeholder="Reply…" style="flex:1"><button class="btn ghost" onclick="replyTicket('${t.id}')">Reply</button></div></div>`).join("")||"<p>No tickets yet.</p>"}</div>`;
    return;
  }
  if(spTab==="notifications"){
    const n=await api("/api/seller/notifications").catch(()=>({notifications:[],unread:0}));
    $("#app").innerHTML=title+`<div class="panel"><h3>Notifications ${n.unread?`(${n.unread} unread)`:""}</h3>
    <button class="btn ghost" onclick="markAllRead()">Mark all read</button>
    ${(n.notifications||[]).map(x=>`<div style="border-bottom:1px solid #eee;padding:10px 0;${x.is_read?"":"background:#f0f7ff"}"><b>${esc(x.title)}</b> <span class="badge">${esc(x.type)}</span><br>${esc(x.body||"")}<br><small>${new Date(x.created_at).toLocaleString("en-IN")}</small> ${x.is_read?"":`<button class="btn ghost" onclick="markRead('${x.id}')">Mark read</button>`}</div>`).join("")||"<p>No notifications yet — new orders, payouts, returns and low-stock alerts will appear here.</p>"}</div>`;
    return;
  }
  if(spTab==="settings"){
    const sec=await api("/api/seller/security").catch(()=>null);
    const docs=await api("/api/seller/documents").catch(()=>[]);
    $("#app").innerHTML=title+`
    <div class="panel"><h3>Security</h3><p>Signed in as <b>${esc(sec?.user?.email||state.user.email||"")}</b> · Role: ${esc(sec?.user?.role||"")}</p>
    <label>New password<input id="sec_pw" type="password" style="width:100%"></label>
    <button class="btn" onclick="changePassword()">Change password</button>
    <p style="color:var(--muted)">${esc(sec?.note||"")}</p>
    <button class="btn ghost" onclick="logout()">Logout</button> <button class="btn ghost" onclick="toast('For account deletion, contact support — your data is preserved for order records.')">Request account deletion</button></div>
    <div class="panel"><h3>KYC documents</h3><p style="color:var(--muted)">Upload ID/bank documents here (also in Store Settings). Admin verifies them.</p>
    <label>Pick file<input type="file" accept="image/*,.pdf" id="kyc_file2"></label> <button class="btn" onclick="uploadKycDoc()">Upload document</button>
    ${(docs||[]).map(d=>`<p>📄 ${esc(d.file_name||d.kind)} — <span class="badge">${esc(d.status)}</span> <small>${new Date(d.created_at).toLocaleDateString("en-IN")}</small></p>`).join("")||"<p>No documents uploaded yet.</p>"}</div>
    <div class="panel"><h3>Help & FAQ</h3><p><b>How do payouts work?</b> Earnings = sales − 10% commission. Request from Wallet tab (min threshold), admin approves & pays to your bank.</p>
    <p><b>Photos rule?</b> Every product needs 3–12 photos. <b>Orders?</b> Update fulfillment status + tracking from Orders tab.</p>
    <p><b>Need help?</b> Open a ticket from the Support tab above.</p></div>`;
    return;
  }
  // store settings
  const st=(await api("/api/seller/store").catch(()=>({seller:null}))).seller||{};
  $("#app").innerHTML=title+`
  <div class="panel"><h3>Store profile</h3><form onsubmit="saveStore(event)">
  <label>Store name<input id="st_name" value="${esc(st.store_name||"")}" style="width:100%"></label>
  <label>Store description<textarea id="st_desc" rows="2" style="width:100%">${esc(st.description||"")}</textarea></label>
  <div class="row"><label>Phone<input id="st_phone" value="${esc(st.phone||"")}"></label><label>Email<input id="st_email" value="${esc(st.email||"")}"></label></div>
  <label>Store address<input id="st_addr" value="${esc(st.address||"")}" style="width:100%"></label>
  <div class="row"><label>GSTIN<input id="st_gstin" value="${esc(st.gstin||"")}"></label><label>PAN<input id="st_pan" value="${esc(st.pan||"")}"></label>
  <label>Payout threshold ₹<input id="st_thr" type="number" value="${st.payout_threshold||500}"></label></div>
  <h3>KYC & bank</h3>
  <p>KYC status: <span class="badge">${esc(st.kyc_status||"pending")}</span> · Bank verified: <b>${st.bank_verified?"Yes":"No"}</b></p>
  <label>KYC document (image/PDF link after upload) — or pick a file to upload now:<input type="file" accept="image/*,.pdf" id="st_kyc_file"></label>
  <div class="row"><label>Bank name<input id="st_bank" value="${esc(st.bank_name||"")}"></label><label>Account holder<input id="st_accname" value="${esc(st.bank_account_name||"")}"></label>
  <label>Account number<input id="st_accnum" placeholder="Leave blank to keep saved number"></label><label>IFSC<input id="st_ifsc" value="${esc(st.bank_ifsc||"")}"></label></div>
  <label>Logo URL (optional, existing photo links work)<input id="st_logo" value="${esc(st.logo_url||"")}"></label>
  <label>Banner URL<input id="st_banner" value="${esc(st.banner_url||"")}"></label>
  <div class="row"><label>Business hours<input id="st_hours" value="${esc(st.business_hours||"")}" placeholder="Mon-Sat 10am-7pm"></label><label>Social links (JSON)<input id="st_social" value="${esc(typeof st.social_links==="string"?st.social_links:JSON.stringify(st.social_links||{}))}" placeholder='{"instagram":"..."}'></label></div>
  <label>Return policy<textarea id="st_retpol" rows="2" style="width:100%">${esc(st.return_policy||"")}</textarea></label>
  <label>Shipping policy<textarea id="st_shipol" rows="2" style="width:100%">${esc(st.shipping_policy||"")}</textarea></label>
  <div class="row"><label>SEO title<input id="st_seot" value="${esc(st.seo_title||"")}"></label><label>SEO description<input id="st_seod" value="${esc(st.seo_description||"")}"></label></div>
  <button class="btn green" style="margin-top:10px">Save store settings</button></form></div>
  <div class="panel"><h3>Account</h3><p>Status: <span class="badge">${esc(st.status||"")}</span> · Commission: ${st.commission_pct||10}% · Store slug: ${esc(st.slug||"")}</p>
  <p style="color:var(--muted)">Sign out: <button class="btn ghost" onclick="logout()">Logout</button></p></div>`;
}
async function applyCustomRange(){const f=$("#spFrom")?.value,t=$("#spTo")?.value;if(!f||!t){toast("Pick both dates.");return;}spRange="custom";try{const d=await api(`/api/seller/dashboard?from=${f}&to=${t}`);spTab="dashboard";state._dash=d;go("seller");}catch(e){toast(e.message);}}
async function importCsv(){const f=$("#sp_csvfile")?.files[0];if(!f){toast("Choose a CSV file first.");return;}const csv=await f.text();try{const r=await api("/api/seller/products/import",{method:"POST",body:{csv}});$("#csvOut").textContent=`Created ${r.created}, errors ${(r.errors||[]).length}`;toast(`Imported ${r.created} product(s).`+(r.errors&&r.errors.length?" "+r.errors[0]:""));go("seller");}catch(e){toast(e.message);}}
function cancelEditProduct(){spEditingId=null;spExistingImages=[];go("seller");}
async function editProductFull(id){
  const products=await api("/api/seller/products").catch(()=>[]);const p=products.find(x=>x.id===id);if(!p){toast("Product not found.");return;}
  spEditingId=id;spExistingImages=[];
  try{const detail=await api("/api/products/"+id);spExistingImages=(detail.images||[]).map(i=>i.url);}catch(e){}
  const set=(sid,v)=>{const el=$(sid);if(el)el.value=v??"";};
  setTimeout(()=>{set("#sp_title",p.title);set("#sp_short",p.short_description||"");set("#sp_desc",p.description||"");set("#sp_cat",p.category_id||"");set("#sp_subcat",p.subcategory||"");set("#sp_brand",p.brand||"");set("#sp_sku",p.sku||"");
  set("#sp_price",p.price);set("#sp_cmp",p.compare_at||"");set("#sp_cost",p.purchase_cost||"");set("#sp_stock",p.stock);set("#sp_minalert",p.min_stock_alert||5);set("#sp_status",p.status==="published"?"published":"draft");
  set("#sp_barcode",p.barcode||"");set("#sp_color",p.color||"");set("#sp_size",p.size||"");set("#sp_material",p.material||"");set("#sp_weight",p.weight||"");set("#sp_dims",p.dimensions||"");set("#sp_warranty",p.warranty||"");
  set("#sp_shipinfo",p.shipping_info||"");set("#sp_taxinfo",p.tax_info||"");set("#sp_tags",p.tags||"");set("#sp_seotitle",p.seo_title||"");set("#sp_seodesc",p.seo_description||"");
  const box=$("#sp_preview");if(box)box.innerHTML=spExistingImages.map(u=>`<img src="${esc(u)}" style="width:80px;height:80px;object-fit:cover;border-radius:8px" alt="">`).join("")+(spExistingImages.length?`<span style="align-self:center">${spExistingImages.length} existing photo(s). Pick new files to replace all.</span>`:"");
  },0);
  window.scrollTo({top:0,behavior:"smooth"});toast("Editing: "+p.title);
}
async function saveProductCommon(e,editing){
  e.preventDefault();
  const files=[...($("#sp_files")?.files||[])];let urls=[...spExistingImages];
  if(files.length){urls=await uploadProductPhotos();}
  if(urls.length<3) throw new Error("Please select at least 3 photos for this product.");
  if(urls.length>12) throw new Error("Maximum 12 photos allowed per product.");
  const body={title:$("#sp_title").value,short_description:$("#sp_short").value,description:$("#sp_desc").value,category_id:$("#sp_cat").value||null,subcategory:$("#sp_subcat").value,brand:$("#sp_brand").value,sku:$("#sp_sku").value,price:+$("#sp_price").value,compare_at:+$("#sp_cmp").value||null,purchase_cost:+$("#sp_cost").value||null,stock:+$("#sp_stock").value,min_stock_alert:+$("#sp_minalert").value||5,status:$("#sp_status").value,barcode:$("#sp_barcode").value,color:$("#sp_color").value,size:$("#sp_size").value,material:$("#sp_material").value,weight:$("#sp_weight").value,dimensions:$("#sp_dims").value,warranty:$("#sp_warranty").value,shipping_info:$("#sp_shipinfo").value,tax_info:$("#sp_taxinfo").value,tags:$("#sp_tags").value,seo_title:$("#sp_seotitle").value,seo_description:$("#sp_seodesc").value,image_urls:urls};
  if(editing){await api("/api/seller/products/"+editing,{method:"POST",body});toast("Product updated. Photos saved.");}
  else{const r=await api("/api/seller/products",{method:"POST",body});toast("Product created ("+(r.slug||"")+"). Photos saved automatically.");}
  spEditingId=null;spExistingImages=[];spTab="products";go("seller");
}
async function saveSellerProduct(e){try{await saveProductCommon(e,spEditingId);}catch(err){toast(err.message);}}
async function duplicateProduct(id){try{await api("/api/seller/products/"+id+"/duplicate",{method:"POST",body:{}});toast("Duplicated as draft copy.");go("seller");}catch(e){toast(e.message);}}
async function toggleProduct(id,status,wasInactive){try{await api("/api/seller/products/"+id,{method:"POST",body:{status:status==="published"?"draft":"published",active:true}});toast("Updated.");go("seller");}catch(e){toast(e.message);}}
async function archiveProduct(id){if(!confirm("Archive this product? It will be hidden from the store (soft-delete, can be restored by editing)."))return;try{await api("/api/seller/products/"+id+"/archive",{method:"POST",body:{}});toast("Product archived.");go("seller");}catch(e){toast(e.message);}}
async function adjustStock(id,delta){const el=$("#stock_"+id);const cur=el?parseInt(el.value,10)||0:0;try{await api("/api/seller/inventory/adjust",{method:"POST",body:{product_id:id,qty:delta,reason:"manual_adjustment"}});toast("Stock updated.");go("seller");}catch(e){toast(e.message);}}
async function setStock(id){const el=$("#stock_"+id);const want=el?parseInt(el.value,10)||0:0;const cur=parseInt(el.dataset.cur||"0",10);/* adjust by delta via adjust endpoint using current fetched value */try{const d=await api("/api/seller/inventory");const curItem=(d.items||[]).find(x=>x.id===id);const curStock=curItem?curItem.stock:0;const delta=want-curStock;if(delta!==0)await api("/api/seller/inventory/adjust",{method:"POST",body:{product_id:id,qty:delta,reason:"manual_adjustment"}});toast("Stock set to "+want+".");go("seller");}catch(e){toast(e.message);}}
function applyOrderFilter(){spSearch=$("#sp_osearch")?.value||"";spStatusF=$("#sp_ofilter")?.value||"";go("seller");}
async function updateFulfillment(orderId,itemId){try{const st=$("#fs_"+orderId+"_"+itemId)?.value;const tr=$("#tr_"+orderId+"_"+itemId)?.value||"";await api("/api/seller/fulfillments",{method:"POST",body:{order_id:orderId,status:st,tracking_number:tr}});toast("Order → "+st);go("seller");}catch(e){toast(e.message);}}
async function printInvoice(orderId){try{const r=await api("/api/seller/invoice?order_id="+encodeURIComponent(orderId));const inv=r.invoice||{};const o=inv.order||{};const a=o.address_snapshot||{};const s=inv.seller||{};const w=window.open("","_blank");if(!w){toast("Allow popups to print invoice.");return;}const rows=(inv.items||[]).map(i=>`<tr><td>${esc(i.title_snapshot||"")}</td><td>${i.qty}</td><td>${fmtINR(i.price_snapshot)}</td><td>${fmtINR((i.price_snapshot||0)*(i.qty||0))}</td></tr>`).join("");w.document.write(`<html><head><title>Invoice ${esc(o.order_number||"")}</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;text-align:left}</style></head><body><h2>BRO SHOP — Tax Invoice (Seller Copy)</h2><p>Order: <b>${esc(o.order_number||"")}</b> · Date: ${new Date(o.created_at||Date.now()).toLocaleDateString("en-IN")}</p><p>Seller: ${esc(s.store_name||"")} ${s.gstin?("· GSTIN "+esc(s.gstin)):""}</p><p>Ship to: ${esc(a.recipient||"")}, ${esc(a.line1||"")}, ${esc(a.city||"")} ${esc(a.postal_code||a.pin||"")}, ${esc(a.state||"")}</p><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>${rows}</table><p>Payment: ${esc(o.payment_method||"")} · Status: ${esc(o.status||"")}</p><script>window.print()<\/script></body></html>`);w.document.close();}catch(e){toast(e.message);}}
async function openMessages(orderId){try{const msgs=await api("/api/seller/messages?order_id="+encodeURIComponent(orderId));const box=$("#sp_msgs");if(!box)return;box.innerHTML=`<div class="panel" style="margin-top:12px"><h3>Messages — order</h3><div>${(msgs||[]).map(m=>`<p><b>${esc(m.sender_role)}</b> · ${new Date(m.created_at).toLocaleString("en-IN")}<br>${esc(m.body)}</p>`).join("")||"<p>No messages yet.</p>"}</div><div class="row"><input id="msg_body" placeholder="Type message to customer…" style="flex:1"><button class="btn" onclick="sendSellerMessage('${orderId}')">Send</button></div></div>`;}catch(e){toast(e.message);}}
async function sendSellerMessage(orderId){try{const b=$("#msg_body")?.value||"";await api("/api/seller/messages",{method:"POST",body:{order_id:orderId,body:b}});toast("Message sent.");openMessages(orderId);}catch(e){toast(e.message);}}
async function requestPayout(){try{await api("/api/seller/payouts/request",{method:"POST",body:{amount:+$("#po_amt").value,method:$("#po_method").value}});toast("Payout requested. Admin will review.");go("seller");}catch(e){toast(e.message);}}
async function saveStore(e){e.preventDefault();try{let kycUrl="";const kf=$("#st_kyc_file")?.files[0];if(kf){const data=await compressImage(kf).catch(async()=>{const r=new FileReader();return await new Promise(res=>{r.onload=()=>res(String(r.result).split(",")[1]);r.readAsDataURL(kf);});});const up=await api("/api/images/upload",{method:"POST",body:{filename:kf.name,data_base64:data}});kycUrl=up.url;}
  const body={store_name:$("#st_name").value,description:$("#st_desc").value,phone:$("#st_phone").value,email:$("#st_email").value,address:$("#st_addr").value,gstin:$("#st_gstin").value,pan:$("#st_pan").value,payout_threshold:+$("#st_thr").value,bank_name:$("#st_bank").value,bank_account_name:$("#st_accname").value,bank_ifsc:$("#st_ifsc").value,logo_url:$("#st_logo").value,banner_url:$("#st_banner")?.value||"",business_hours:$("#st_hours")?.value||"",return_policy:$("#st_retpol")?.value||"",shipping_policy:$("#st_shipol")?.value||"",seo_title:$("#st_seot")?.value||"",seo_description:$("#st_seod")?.value||"",social_links:$("#st_social")?.value||"{}"};const acc=$("#st_accnum").value;if(acc)body.bank_account_number=acc;if(kycUrl)body.kyc_document_url=kycUrl;
  await api("/api/seller/store",{method:"POST",body});toast("Store settings saved.");}catch(e){toast(e.message);}}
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
  const [stats,apps,orders,payments,audit,sellers,payouts,returnsList,tickets,admProducts]=await Promise.all(["stats","applications","orders","payments","audit","sellers","payouts","returns","tickets","products"].map(x=>api("/api/admin/"+x).catch(()=>x==="stats"?{}:[])));
  $("#app").innerHTML=`<h1>Admin</h1>
  <div class="row">${[["Users",stats.users],["Products",stats.products],["Orders",stats.orders],["Approved sellers",stats.sellers],["Pending applications",stats.pending_apps],["Revenue (paid) ₹",stats.revenue_k]].map(([t,v])=>`<div class="panel" style="min-width:150px"><b style="font-size:24px">${v??0}</b><br>${t}</div>`).join("")}</div>
  <div class="panel"><h3>Sellers</h3><table><tr><th>Store</th><th>Status</th><th>KYC</th><th>Bank</th><th>Products</th><th>Revenue</th><th>Commission %</th><th>Documents</th><th>Action</th></tr>
  ${(sellers||[]).map(s=>`<tr><td><b>${esc(s.store_name||"")}</b><br><small>${esc(s.slug||"")}</small></td><td><span class="badge">${esc(s.status||"")}</span></td><td>${esc(s.kyc_status||"pending")}${s.rejection_reason?`<br><small>${esc(s.rejection_reason)}</small>`:""}</td><td>${s.bank_verified?"✅ "+esc(s.bank_name||"")+" "+esc(s.bank_account_number||""):"—"}</td><td>${s.product_count||0}</td><td>${fmtINR(s.revenue)}</td>
  <td><input id="admcomm_${s.id}" type="number" step="0.5" min="0" max="50" value="${s.commission_pct||10}" style="width:60px"> <button class="btn ghost" onclick="adminSetCommission('${s.id}')">Set</button></td>
  <td>${(s.documents||[]).map(d=>`<a href="${esc(d.url)}" target="_blank">${esc(d.file_name||d.kind)}</a> (${esc(d.status)}) <button class="btn ghost" onclick="adminSellerAct('documents/review','${d.id}',{status:'verified'})">Verify</button> <button class="btn ghost" onclick="adminSellerAct('documents/review','${d.id}',{status:'rejected'})">Reject</button><br>`).join("")||"—"}</td>
  <td>${s.status==="suspended"?`<button class="btn green" onclick="adminSellerAct('sellers/activate','${s.id}')">Activate</button>`:`<button class="btn ghost" onclick="adminSellerAct('sellers/suspend','${s.id}')">Suspend</button>`}
  ${s.kyc_status!=="verified"?`<button class="btn ghost" onclick="adminSellerAct('sellers/kyc','${s.id}',{status:'verified'})">KYC OK</button> <button class="btn ghost" onclick="adminSellerAct('sellers/kyc','${s.id}',{status:'rejected',reason:prompt('Rejection reason')||''})">KYC Reject</button>`:""}
  ${!s.bank_verified?`<button class="btn ghost" onclick="adminSellerAct('sellers/bank-verify','${s.id}')">Verify bank</button>`:""}</td></tr>`).join("")||"<tr><td colspan='9'>No sellers yet.</td></tr>"}</table></div>
  <div class="panel"><h3>Payouts</h3><table><tr><th>Seller</th><th>Amount</th><th>Status</th><th>Requested</th><th>Action</th></tr>
  ${(payouts||[]).map(p=>`<tr><td>${esc(p.seller_id||"").slice(0,8)}…</td><td>${fmtINR(p.amount)}</td><td><span class="badge">${esc(p.status)}</span>${p.note?`<br><small>${esc(p.note)}</small>`:""}</td><td>${new Date(p.created_at).toLocaleString("en-IN")}</td>
  <td>${p.status==="paid"?"—":`<button class="btn ghost" onclick="adminPayoutAct('${p.id}','approve')">Approve</button> <button class="btn green" onclick="adminPayoutAct('${p.id}','paid')">Mark paid</button> <button class="btn ghost" onclick="adminPayoutAct('${p.id}','reject')">Reject</button>`}</td></tr>`).join("")||"<tr><td colspan='5'>No payout requests.</td></tr>"}</table></div>
  <div class="panel"><h3>Products (review)</h3><table><tr><th>Title</th><th>Seller</th><th>Status</th><th>Price</th><th>Action</th></tr>
  ${(admProducts||[]).map(p=>`<tr><td>${esc(p.title)}</td><td>${esc(p.seller_name||"")}</td><td><span class="badge">${esc(p.status)}</span>${p.active===false?" (inactive)":""}</td><td>${fmtINR(p.price)}</td>
  <td><button class="btn green" onclick="adminSellerAct('products/review','${p.id}',{action:'approve'})">Approve</button> <button class="btn ghost" onclick="adminSellerAct('products/review','${p.id}',{action:'reject',reason:prompt('Rejection reason')||''})">Reject</button></td></tr>`).join("")||"<tr><td colspan='5'>No products.</td></tr>"}</table></div>
  <div class="panel"><h3>Returns & disputes</h3><table><tr><th>Order</th><th>Reason</th><th>Refund</th><th>Status</th><th>Action</th></tr>
  ${(returnsList||[]).map(r=>`<tr><td>${esc(r.order_id||"").slice(0,8)}…</td><td>${esc(r.reason||"")}</td><td>${fmtINR(r.refund_amount)}</td><td><span class="badge">${esc(r.status)}</span>${r.admin_note?`<br><small>${esc(r.admin_note)}</small>`:""}</td>
  <td><button class="btn green" onclick="adminSellerAct('returns/action','${r.id}',{action:'approve_refund'})">Approve refund</button> <button class="btn ghost" onclick="adminSellerAct('returns/action','${r.id}',{action:'reject',admin_note:prompt('Note')||''})">Reject</button> <button class="btn ghost" onclick="adminSellerAct('returns/action','${r.id}',{action:'escalate_resolve'})">Resolve received</button></td></tr>`).join("")||"<tr><td colspan='5'>No returns.</td></tr>"}</table></div>
  <div class="panel"><h3>Support tickets</h3>${(tickets||[]).map(t=>`<div style="border-bottom:1px solid #eee;padding:8px 0"><b>${esc(t.subject)}</b> <span class="badge">${esc(t.status)}</span> <span class="badge">${esc(t.priority)}</span><br><small>${esc(t.category)} · seller ${esc(t.seller_id||"").slice(0,8)}…</small>
  <div class="row" style="margin-top:6px"><input id="admtk_${t.id}" placeholder="Reply to seller…" style="flex:1"><select id="admtks_${t.id}"><option value="">Keep status</option><option value="in_progress">in_progress</option><option value="resolved">resolved</option><option value="closed">closed</option></select><button class="btn" onclick="adminReplyTicket('${t.id}')">Reply</button></div></div>`).join("")||"<p>No tickets.</p>"}</div>
  <div class="panel"><h3>Announcement to all sellers</h3><div class="row"><input id="adm_ann_title" placeholder="Title e.g. Festival sale starts Friday" style="flex:1"><input id="adm_ann_body" placeholder="Details (optional)" style="flex:2"><button class="btn" onclick="adminBroadcast()">Send announcement</button></div></div>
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
async function createShipment(){try{const order_id=$("#sh_order").value.trim();if(!order_id){toast("Paste an Order ID first (from Orders tab).");return;}await api("/api/seller/shipments",{method:"POST",body:{order_id,tracking_number:$("#sh_track").value.trim(),carrier:$("#sh_carrier").value.trim()||"Shiprocket"}});toast("Shipment created.");go("seller");}catch(e){toast(e.message);}}
async function updateShipment(id){try{await api("/api/seller/shipments/"+id,{method:"POST",body:{status:$("#shst_"+id).value}});toast("Shipment updated.");go("seller");}catch(e){toast(e.message);}}
async function updateReturn(id){try{await api("/api/seller/returns/"+id,{method:"POST",body:{status:$("#retst_"+id).value}});toast("Return updated.");go("seller");}catch(e){toast(e.message);}}
async function createCoupon(){try{const type=$("#cp_type").value,val=+$("#cp_val").value||0;if(!$("#cp_code").value.trim()||!val){toast("Code and value are required.");return;}await api("/api/seller/coupons",{method:"POST",body:{code:$("#cp_code").value.trim(),offer_type:type,pct:type==="pct"?val:0,value:type==="value"?val:0,min_spend:+$("#cp_min").value||0,max_uses:+$("#cp_max").value||null,expires_at:$("#cp_exp").value||null}});toast("Coupon created.");go("seller");}catch(e){toast(e.message);}}
async function toggleCoupon(id,active){try{await api("/api/seller/coupons/"+id,{method:"POST",body:{active}});toast("Coupon updated.");go("seller");}catch(e){toast(e.message);}}
async function replyReview(id){try{const reply=$("#rvrep_"+id).value.trim();if(!reply){toast("Write a reply first.");return;}await api("/api/seller/reviews/"+id,{method:"POST",body:{reply}});toast("Reply posted.");go("seller");}catch(e){toast(e.message);}}
async function downloadReportCsv(){try{const r=await api("/api/seller/reports?days=30");const blob=new Blob([r.csv||"date,revenue,orders,qty\n"],{type:"text/csv"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="broshop-sales-report-30days.csv";a.click();URL.revokeObjectURL(a.href);}catch(e){toast(e.message);}}
async function addStaff(){try{if(!$("#stf_email").value.trim()){toast("Staff email is required.");return;}await api("/api/seller/staff",{method:"POST",body:{name:$("#stf_name").value,email:$("#stf_email").value.trim(),role:$("#stf_role").value}});toast("Staff added.");go("seller");}catch(e){toast(e.message);}}
async function toggleStaff(id,active){try{await api("/api/seller/staff/"+id,{method:"POST",body:{active}});toast("Staff updated.");go("seller");}catch(e){toast(e.message);}}
async function createTicket(){try{if(!$("#tk_sub").value.trim()){toast("Subject is required.");return;}await api("/api/seller/tickets",{method:"POST",body:{subject:$("#tk_sub").value,category:$("#tk_cat").value,priority:$("#tk_pri").value,body:$("#tk_body").value}});toast("Ticket opened.");go("seller");}catch(e){toast(e.message);}}
async function replyTicket(id){try{const body=$("#tkrep_"+id).value.trim();if(!body){toast("Write a message first.");return;}await api("/api/seller/tickets/"+id,{method:"POST",body:{body}});toast("Reply sent.");go("seller");}catch(e){toast(e.message);}}
async function markAllRead(){try{await api("/api/seller/notifications/read",{method:"POST",body:{}});toast("All marked read.");go("seller");}catch(e){toast(e.message);}}
async function markRead(id){try{await api("/api/seller/notifications/read",{method:"POST",body:{id}});go("seller");}catch(e){toast(e.message);}}
async function changePassword(){try{const pw=$("#sec_pw").value;if(!pw||pw.length<6){toast("Password must be at least 6 characters.");return;}await api("/api/seller/security/password",{method:"POST",body:{new_password:pw}});toast("Password changed.");$("#sec_pw").value="";}catch(e){toast(e.message);}}
async function uploadKycDoc(){try{const f=$("#kyc_file2")?.files[0];if(!f){toast("Pick a file first.");return;}let data;try{data=await compressImage(f);}catch(e){const r=new FileReader();data=await new Promise(res=>{r.onload=()=>res(String(r.result).split(",")[1]);r.readAsDataURL(f);});}const up=await api("/api/images/upload",{method:"POST",body:{filename:f.name,data_base64:data}});await api("/api/seller/documents",{method:"POST",body:{url:up.url,kind:"kyc",file_name:f.name}});toast("Document uploaded. Admin will verify it.");go("seller");}catch(e){toast(e.message);}}
async function adminSellerAct(path,id,extra){try{await api("/api/admin/"+path,{method:"POST",body:{id,...(extra||{})}});toast("Done.");vAdmin();}catch(e){toast(e.message);}}
async function adminPayoutAct(id,status){try{await api("/api/admin/payouts/"+status,{method:"POST",body:{id}});toast("Payout "+status+".");vAdmin();}catch(e){toast(e.message);}}
async function adminSetCommission(id){const el=$("#admcomm_"+id);const v=el?parseFloat(el.value):NaN;if(isNaN(v)||v<0||v>50){toast("Commission must be 0-50%.");return;}try{await api("/api/admin/sellers/commission",{method:"POST",body:{id,commission_pct:v}});toast("Commission updated.");vAdmin();}catch(e){toast(e.message);}}
async function adminBroadcast(){try{const title=$("#adm_ann_title").value.trim(),body=$("#adm_ann_body").value.trim();if(!title){toast("Announcement title is required.");return;}const r=await api("/api/admin/announce",{method:"POST",body:{title,body}});toast("Sent to "+(r.sent||0)+" seller(s).");}catch(e){toast(e.message);}}
async function adminReplyTicket(id){try{await api("/api/admin/tickets/"+id,{method:"POST",body:{body:$("#admtk_"+id)?.value||"",status:$("#admtks_"+id)?.value||""}});toast("Reply sent.");vAdmin();}catch(e){toast(e.message);}}

// URL state (PRD: preserve search/filter in URL)
function syncUrl(){const u=new URLSearchParams();if(state.view) u.set("view",state.view);if(state.cat)u.set("category",state.cat);if(state.q)u.set("q",state.q);if(state.sort!=="new")u.set("sort",state.sort);history.replaceState(null,"","?"+u);}
const _go=go; go=function(v,a){_go(v,a);syncUrl();};
(async()=>{const u=new URLSearchParams(location.search);state.cat=u.get("category")||"";state.q=u.get("q")||"";state.sort=u.get("sort")||"new";$("#q").value=state.q;
  syncNav(); await loadCats(); await refreshCartCount();
  if(state.token){try{const me=await api("/api/auth/me"); if(me.user){state.user=me.user;localStorage.setItem("bro_user",JSON.stringify(me.user));syncNav();}}catch(e){}}
  go(u.get("view")||"home");})();
