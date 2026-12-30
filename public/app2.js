async function vHome(){
  $("#app").innerHTML=skeleton(8);
  loadWishIds();
  const [prods,deals,trend,cats,sellers]=await Promise.all([api("/api/products?per=12").catch(()=>({items:[]})),api("/api/products?per=12&sort=discount").catch(()=>({items:[]})),api("/api/products?per=12&sort=popular").catch(()=>({items:[]})),api("/api/categories").catch(()=>[]),api("/api/sellers").catch(()=>[])]);
  let recentHtml="";
  try{const ids=JSON.parse(localStorage.getItem("bro_recent")||"[]"); if(ids.length){const all=await api("/api/products?per=48").catch(()=>({items:[]})); const rec=(all.items||[]).filter(p=>ids.includes(p.id)); if(rec.length) recentHtml=`<div class="secthead"><h2>Recently viewed</h2><button onclick="go('shop')">View all →</button></div><div class="rail">${rec.map(card).join("")}</div>`;}}catch(e){}
  $("#app").innerHTML=`
  <section class="hero"><h1>Discover more.<br>Shop better.</h1><p>India's friendly marketplace for fashion, electronics, home and everyday essentials — from BRO SHOP and trusted Indian sellers. Pay online or cash on delivery.</p>
  <div class="row" style="position:relative;z-index:1;margin-top:14px"><button class="cta" onclick="go('shop')">Start shopping</button><button class="cta light" onclick="go('seller-apply')">Sell on BRO SHOP</button></div>
  <div class="stats"><div><b>${prods.total||(prods.items||[]).length}+</b><br>products</div><div><b>${cats.length}</b><br>categories</div><div><b>₹499+</b><br>free shipping</div><div><b>COD</b><br>cash on delivery</div></div></section>
  <div class="promo" style="margin-top:16px">
    <div class="pb"><b>⚡ Flash deals</b><p>Biggest discounts right now, updated from live prices.</p><button class="btn sm" onclick="state.sort='discount';go('shop')">See deals</button></div>
    <div class="pb blue"><b>🎟️ Coupons & offers</b><p>Real active coupons you can apply at checkout.</p><button class="btn sm" onclick="go('coupons')">View coupons</button></div>
    <div class="pb green"><b>🏪 Sell on BRO SHOP</b><p>Open your store free and reach buyers across India.</p><button class="btn sm" onclick="go('seller-apply')">Become a seller</button></div>
  </div>
  <div class="secthead"><h2>Shop by category</h2><button onclick="go('categories')">All categories →</button></div>
  <div class="catgrid">${cats.map(c=>`<a class="catcard" href="#" onclick="setCat('${c.slug}');return false"><span class="ci">${catIcon(c.slug,c.name)}</span><b>${esc(c.name)}</b></a>`).join("")||"<p>No categories yet.</p>"}</div>
  <div class="secthead"><h2>⚡ Flash deals</h2><button onclick="state.sort='discount';go('shop')">See all →</button></div>
  <div class="rail">${(deals.items||[]).filter(p=>p.discount_pct>0).map(card).join("")||(deals.items||[]).map(card).join("")||"<p>No deals yet.</p>"}</div>
  <div class="secthead"><h2>🔥 Trending now</h2><button onclick="state.sort='popular';go('shop')">See all →</button></div>
  <div class="rail">${(trend.items||[]).map(card).join("")||"<p>No products yet.</p>"}</div>
  ${recentHtml}
  <div class="secthead"><h2>✨ New arrivals</h2><button onclick="go('shop')">View all →</button></div>
  <div class="grid">${(prods.items||[]).map(card).join("")||"<p>No products yet.</p>"}</div>
  ${sellers&&sellers.length?`<div class="secthead"><h2>Featured sellers</h2></div><div class="rail">${sellers.map(s=>`<div class="card"><div class="b" style="align-items:flex-start"><b style="font-size:16px">🏪 ${esc(s.store_name)}</b><span class="sellerline">${s.product_count||0} products</span><p class="sellerline">${esc((s.description||"").slice(0,80))}</p><div class="row"><button class="btn orange sm" onclick="go('store','${s.id}')">Visit store</button></div></div></div>`).join("")}</div>`:""}
  <div class="panel"><h3>Get offers on this device</h3><p style="color:var(--muted)">Save your email here for sale reminders. No spam — unsubscribe anytime in Settings.</p><div class="row"><input id="nl_email" type="email" placeholder="you@example.com" style="flex:1;min-width:200px"><button class="btn orange" onclick="subscribeNL()">Subscribe</button></div></div>`;
}
function subscribeNL(){const e=$("#nl_email")?.value.trim();if(!e||!e.includes("@")){toast("Enter a valid email.");return;}try{let a=JSON.parse(localStorage.getItem("bro_news")||"[]");if(!a.includes(e))a.push(e);localStorage.setItem("bro_news",JSON.stringify(a));}catch(err){}toast("Subscribed on this device. Thank you!");$("#nl_email").value="";}
async function vCategories(){
  const cats=await api("/api/categories").catch(()=>[]);
  $("#app").innerHTML=`<h1>Categories</h1><p style="color:var(--muted)">Browse everything by category.</p>
  <div class="catgrid" style="margin-top:14px">
  <a class="catcard" href="#" onclick="setCat('');return false"><span class="ci">🛍️</span><b>All products</b></a>
  ${cats.map(c=>`<a class="catcard" href="#" onclick="setCat('${c.slug}');return false"><span class="ci">${catIcon(c.slug,c.name)}</span><b>${esc(c.name)}</b></a>`).join("")||"<p>No categories yet.</p>"}</div>`;
}
let F={min_price:"",max_price:"",brand:"",min_rating:"",min_discount:"",in_stock:"",seller_id:""};
async function vShop(){
  loadWishIds();
  const qs=new URLSearchParams({page:state.page,per:24,sort:state.sort});
  if(state.cat)qs.set("category",state.cat); if(state.q)qs.set("q",state.q);
  Object.entries(F).forEach(([k,v])=>{if(v)qs.set(k,v);});
  const [d,sellers]=await Promise.all([api("/api/products?"+qs).catch(e=>({items:[],error:e.message})),api("/api/sellers").catch(()=>[])]);
  const brands=[...new Set((d.items||[]).map(p=>p.brand).filter(Boolean))];
  const sortOpts=[["new","Newest"],["popular","Most popular"],["discount","Discount"],["rating","Top rated"],["price_asc","Price: low to high"],["price_desc","Price: high to low"]];
  $("#app").innerHTML=`<h1>${esc(state.q?('Results for “'+state.q+'”'):(state.cat||"All products"))}</h1>
  <div class="steps"><span class="on">Browse</span><span>Product</span><span>Bag</span><span>Checkout</span></div>
  <div class="panel" style="padding:14px"><div class="row">
    <label style="margin:0">Sort <select onchange="state.sort=this.value;go('shop')">${sortOpts.map(([v,t])=>`<option value="${v}" ${state.sort===v?"selected":""}>${t}</option>`).join("")}</select></label>
    <label style="margin:0">Min ₹<input id="f_min" type="number" value="${esc(F.min_price)}" style="width:90px"></label>
    <label style="margin:0">Max ₹<input id="f_max" type="number" value="${esc(F.max_price)}" style="width:90px"></label>
    <label style="margin:0">Brand <input id="f_brand" list="brandList" value="${esc(F.brand)}" style="width:120px"><datalist id="brandList">${brands.map(b=>`<option value="${esc(b)}">`).join("")}</datalist></label>
    <label style="margin:0">Rating <select id="f_rating"><option value="">Any</option>${[3,4,4.5].map(r=>`<option value="${r}" ${String(F.min_rating)===String(r)?"selected":""}>${r}★ & above</option>`).join("")}</select></label>
    <label style="margin:0">Discount <select id="f_disc"><option value="">Any</option>${[10,25,50].map(r=>`<option value="${r}" ${String(F.min_discount)===String(r)?"selected":""}>${r}% & above</option>`).join("")}</select></label>
    <label style="margin:0">Seller <select id="f_seller"><option value="">All sellers</option>${(sellers||[]).map(s=>`<option value="${s.id}" ${F.seller_id===s.id?"selected":""}>${esc(s.store_name)}</option>`).join("")}</select></label>
    <label style="margin:0"><input id="f_stock" type="checkbox" ${F.in_stock?"checked":""}> In stock only</label>
    <button class="btn orange sm" onclick="applyFilters()">Apply filters</button>
    <button class="btn ghost sm" onclick="clearFilters()">Clear</button>
  </div><p style="color:var(--muted);margin-top:8px">${d.total||0} product(s) found ${F.min_price||F.max_price||F.brand||F.min_rating||F.min_discount||F.in_stock||F.seller_id?"· filters applied":""}</p></div>
  ${state.q?`<div class="row"><button class="btn ghost sm" onclick="state.q='';document.querySelector('#q').value='';go('shop')">Clear search ✕</button></div>`:""}
  ${d.error?`<div class="err">${esc(d.error)}</div>`:(d.items||[]).length?`<div class="grid">${d.items.map(card).join("")}</div>`:emptyState("🔍","No products match","Try clearing filters or searching something else.","Clear filters","clearFilters()")}
  <div class="row" style="margin-top:20px"><button class="btn ghost" ${state.page<=1?"disabled":""} onclick="state.page--;go('shop')">← Previous</button><span>Page ${state.page}</span><button class="btn ghost" ${!d.has_more?"disabled":""} onclick="state.page++;go('shop')">Next →</button></div>`;
}
function applyFilters(){F={min_price:$("#f_min").value.trim(),max_price:$("#f_max").value.trim(),brand:$("#f_brand").value.trim(),min_rating:$("#f_rating").value,min_discount:$("#f_disc").value,seller_id:$("#f_seller").value,in_stock:$("#f_stock").checked?"1":""};state.page=1;go("shop");}
function clearFilters(){F={min_price:"",max_price:"",brand:"",min_rating:"",min_discount:"",in_stock:"",seller_id:""};state.q="";const q=$("#q");if(q)q.value="";state.page=1;go("shop");}
function setMain(url,el){const m=$("#pdMain");if(m)m.src=url;document.querySelectorAll(".thumbs img").forEach(i=>i.classList.remove("on"));if(el)el.classList.add("on");}
function qtyStep(d){const el=$("#qty");if(!el)return;let v=parseInt(el.value||"1",10)+d;v=Math.max(1,Math.min(parseInt(el.max||"99",10),v));el.value=v;}
function checkPin(){const pin=$("#pinIn")?.value.trim()||"";const box=$("#pinOut");if(!/^[1-9][0-9]{5}$/.test(pin)){box.innerHTML=`<span class="badge bad">Enter a valid 6-digit PIN</span>`;return;}box.innerHTML=`<span class="badge">PIN ${pin} looks serviceable — COD eligibility is confirmed at checkout.</span>`;}
function recordRecent(id){try{let a=JSON.parse(localStorage.getItem("bro_recent")||"[]");a=[id,...a.filter(x=>x!==id)].slice(0,8);localStorage.setItem("bro_recent",JSON.stringify(a));}catch(e){}}
