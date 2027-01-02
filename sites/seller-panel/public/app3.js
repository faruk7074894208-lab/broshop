async function vProduct(id){
  let p; try{p=await api("/api/products/"+id);}catch(e){$("#app").innerHTML=`<div class="err">${esc(e.message)}</div><button class="btn ghost" style="margin-top:10px" onclick="go('shop')">← Back to shop</button>`;return;}
  recordRecent(p.id); loadWishIds();
  const off=p.discount_pct||0; const wished=state.wishIds.includes(p.id);
  let coupons=[]; try{coupons=await api("/api/coupons");}catch(e){}
  let related=[]; try{const rq=p.seller_id?"/api/products?per=12&seller_id="+encodeURIComponent(p.seller_id):"/api/products?per=12&sort=popular"; const rd=await api(rq); related=(rd.items||[]).filter(x=>x.id!==p.id);}catch(e){}
  const imgs=(p.images||[]).map(i=>i.url).filter(Boolean); const main=imgs[0]||PH;
  const specs=[["Brand",p.brand],["SKU",p.sku],["Color",p.color],["Size",p.size],["Material",p.material],["Warranty",p.warranty],["Weight",p.weight],["Dimensions",p.dimensions],["Subcategory",p.subcategory]].filter(x=>x[1]);
  $("#app").innerHTML=`<button class="btn ghost" onclick="go('shop')">← Back to shop</button>
  <div class="detail" style="margin-top:16px"><div class="gallery"><img id="pdMain" class="main" src="${esc(main)}" alt="${esc(p.title)}">
  ${imgs.length>1?`<div class="thumbs">${imgs.map((u,i)=>`<img src="${esc(u)}" class="${i===0?"on":""}" alt="" onclick="setMain('${esc(u)}',this)">`).join("")}</div>`:""}</div>
  <div><span class="tag">${esc(p.category||"")}</span> ${p.seller?`<button class="tag" style="border:0;cursor:pointer" onclick="go('store','${p.seller.id}')">Sold by ${esc(p.seller_name||p.seller.store_name)}</button>`:`<span class="tag">Sold by BRO SHOP</span>`}
  <h1>${esc(p.title)}</h1>${p.rating||p.review_count?`<div class="row">${starsHTML(p.rating,p.review_count||0)}<button class="btn ghost sm" onclick="go('reviews','${p.id}')">See all reviews</button></div>`:""}
  <div class="price" style="font-size:26px">${fmtINR(p.price)} ${p.compare_at&&p.compare_at>p.price?`<span class="old">${fmtINR(p.compare_at)}</span> <span class="off">${off}% off</span>`:""}</div>
  <p>${esc(p.description||"")}</p><p>${stockBadge(p)} ${p.sku?`· SKU ${esc(p.sku)}`:""}</p>
  ${coupons.length?`<div class="panel" style="padding:12px"><b>🎟️ Offers</b>${coupons.slice(0,3).map(c=>`<div class="kv"><span><b>${esc(c.code)}</b> · ${c.offer_type==="pct"?c.pct+"% off":fmtINR(c.value)+" off"}${c.min_spend?` on ₹${Number(c.min_spend).toLocaleString("en-IN")}+`:""}</span><button class="btn ghost sm" onclick="copyCode('${esc(c.code)}')">Copy</button></div>`).join("")}</div>`:""}
  <label>Quantity</label><div class="row"><button class="btn ghost sm" onclick="qtyStep(-1)">−</button><input id="qty" type="number" min="1" max="${p.stock||1}" value="1" style="width:80px;text-align:center"><button class="btn ghost sm" onclick="qtyStep(1)">+</button></div>
  <div class="row" style="margin-top:12px"><button class="btn" ${p.stock<=0?"disabled":""} onclick="addToCart('${p.id}',+document.querySelector('#qty').value)">🛍️ Add to Bag</button>
  <button class="btn green" ${p.stock<=0?"disabled":""} onclick="buyNow('${p.id}')">Buy Now</button>
  <button class="wishbtn ${wished?"on":""}" style="position:static" aria-label="Wishlist" onclick="toggleWish('${p.id}',this)">${wished?"♥":"♡"}</button></div>
  <div class="panel" style="padding:12px"><b>Check delivery</b><div class="row" style="margin-top:8px"><input id="pinIn" inputmode="numeric" maxlength="6" placeholder="Enter PIN code" style="width:160px"><button class="btn ghost sm" onclick="checkPin()">Check</button></div><div id="pinOut" style="margin-top:8px"></div><p style="color:var(--muted);font-size:13px">Free shipping over ₹499 · Cash on Delivery available · Easy returns*</p></div>
  ${specs.length?`<h3>Specifications</h3><div class="panel" style="padding:12px">${specs.map(([k,v])=>`<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>`:""}
  ${p.seller?`<div class="panel" style="padding:14px"><b>Seller: ${esc(p.seller.store_name)}</b>${p.seller.description?`<p class="sellerline">${esc(p.seller.description)}</p>`:""}${p.seller.business_hours?`<p class="sellerline">🕐 ${esc(p.seller.business_hours)}</p>`:""}${p.seller.return_policy?`<p class="sellerline">↩️ ${esc(p.seller.return_policy)}</p>`:""}${p.seller.shipping_policy?`<p class="sellerline">🚚 ${esc(p.seller.shipping_policy)}</p>`:""}<button class="btn ghost sm" style="margin-top:8px" onclick="go('store','${p.seller.id}')">Visit store →</button></div>`:""}
  <h3>Reviews</h3>${(p.reviews||[]).slice(0,3).map(r=>`<div class="panel"><b>${"★".repeat(r.rating||0)}</b> by ${esc(r.user_name||"Customer")} ${r.verified_purchase?'<span class="badge blue">Verified purchase</span>':""}<p>${esc(r.text||"")}</p>${r.seller_reply?`<p style="color:var(--green)"><b>Seller reply:</b> ${esc(r.seller_reply)}</p>`:""}</div>`).join("")||"<p>No reviews yet — be the first after purchasing.</p>"}
  ${(p.reviews||[]).length>3?`<button class="btn ghost" onclick="go('reviews','${p.id}')">See all reviews</button>`:""}
  ${state.user?`<div class="panel"><h4>Write a review</h4><p class="sellerline">Only verified buyers can review this product (server-checked).</p><label>Rating (1–5) <input id="rvRating" type="number" min="1" max="5" value="5" style="width:80px"></label><label>Review <textarea id="rvText" rows="3" style="width:100%"></textarea></label><button class="btn orange" onclick="submitReview('${p.id}')">Post review</button></div>`:`<p><a href="#" onclick="go('auth');return false">Sign in</a> to review a purchased product.</p>`}
  </div></div>
  ${related.length?`<div class="secthead"><h2>You may also like</h2></div><div class="rail">${related.map(card).join("")}</div>`:""}
  <div class="stickybuy"><div><b>${fmtINR(p.price)}</b><br><span class="sellerline">${p.stock>0?"In stock":"Out of stock"}</span></div><button class="btn ghost" ${p.stock<=0?"disabled":""} onclick="addToCart('${p.id}',+document.querySelector('#qty').value)">Add to Bag</button><button class="btn orange" ${p.stock<=0?"disabled":""} onclick="buyNow('${p.id}')">Buy Now</button></div>`;
  document.body.classList.add("hassticky");
}
async function buyNow(id){await addToCart(id,+($('#qty')?.value||1));go(state.user?"checkout":"auth");}
async function toggleWish(id,el){try{const r=await api("/api/wishlist/toggle",{method:"POST",body:{product_id:id}});if(r.wishlisted){if(!state.wishIds.includes(id))state.wishIds.push(id);}else{state.wishIds=state.wishIds.filter(x=>x!==id);}if(el){el.classList.toggle("on",!!r.wishlisted);el.textContent=r.wishlisted?"♥":"♡";}toast(r.wishlisted?"Saved to wishlist.":"Removed from wishlist.");if(state.view==="wishlist")vWishlist();}catch(e){toast(state.user?e.message:"Sign in to use your wishlist.");}}
async function submitReview(pid){try{await api("/api/reviews",{method:"POST",body:{product_id:pid,rating:+$("#rvRating").value,text:$("#rvText").value}});toast("Review posted.");go(state.view==="reviews"?"reviews":"product",pid);}catch(e){toast(e.message);}}
async function copyCode(code){try{await navigator.clipboard.writeText(code);toast("Code "+code+" copied.");}catch(e){toast("Coupon code: "+code);} }
async function vReviews(pid){
  let d=null,p=null; try{d=await api("/api/product-reviews/"+pid);}catch(e){}
  try{p=await api("/api/products/"+pid);}catch(e){}
  if(!d){$("#app").innerHTML=`<div class="err">Could not load reviews.</div>`;return;}
  const dist=d.distribution||{}; const total=Math.max(1,d.count||0);
  $("#app").innerHTML=`<button class="btn ghost" onclick="go('product','${pid}')">← Back to product</button>
  <h1>${p?esc(p.title):"Ratings & reviews"}</h1>
  <div class="detail" style="grid-template-columns:280px 1fr;align-items:start">
  <div class="panel" style="text-align:center"><div style="font-size:44px;font-weight:800">${d.avg||0}</div>${starsHTML(d.avg,d.count)}<div style="margin-top:12px">${[5,4,3,2,1].map(s=>`<div class="kv"><span>${s}★</span><span style="flex:1;margin:0 8px;background:#eef2f7;border-radius:99px;height:10px;overflow:hidden;display:inline-block"><span style="display:block;height:100%;width:${Math.round(((dist[s]||0)/total)*100)}%;background:#f5a623"></span></span><b>${dist[s]||0}</b></div>`).join("")}</div></div>
  <div>${d.reviews&&d.reviews.length?d.reviews.map(r=>`<div class="panel"><b>${"★".repeat(r.rating||0)}</b> by ${esc(r.user_name||"Customer")} ${r.verified_purchase?'<span class="badge blue">Verified purchase</span>':""} <span class="sellerline">${r.created_at?new Date(r.created_at).toLocaleDateString("en-IN"):""}</span><p>${esc(r.text||"")}</p>${r.seller_reply?`<p style="color:var(--green)"><b>Seller reply:</b> ${esc(r.seller_reply)}</p>`:""}</div>`).join(""):emptyState("⭐","No reviews yet","Reviews appear here after verified buyers purchase this product.")}
  ${state.user?`<div class="panel"><h4>Write a review</h4><p class="sellerline">You can only review a product you have purchased (server-checked).</p><label>Rating (1–5) <input id="rvRating" type="number" min="1" max="5" value="5" style="width:80px"></label><label>Review <textarea id="rvText" rows="3" style="width:100%"></textarea></label><button class="btn orange" onclick="submitReview('${pid}')">Post review</button></div>`:`<p><a href="#" onclick="go('auth');return false">Sign in</a> to review.</p>`}</div></div>`;
}
async function vWishlist(){
  if(!state.user){$("#app").innerHTML=`<h1>Wishlist</h1>`+emptyState("♥","Sign in to see your wishlist","Your saved items will appear here across devices.","Sign in","go('auth')");return;}
  const d=await api("/api/wishlist/items").catch(()=>({items:[]}));
  state.wishIds=(d.items||[]).map(x=>x.id);
  $("#app").innerHTML=`<h1>My wishlist</h1>${state.wishIds.length?`<div class="grid">${(d.items||[]).map(card).join("")}</div>`:emptyState("♥","Your wishlist is empty","Tap the heart on any product to save it here.","Browse products","go('shop')")}`;
}
