const $=s=>document.querySelector(s);
const state={user:JSON.parse(localStorage.getItem('bro_user')||'null'),token:localStorage.getItem('bro_token')||'',guest_id:localStorage.getItem('bro_guest')||('g'+Math.random().toString(36).slice(2)),cat:'',q:'',sort:'new',page:1,addresses:[],cart:[],quote:null,view:'home',arg:'',wishIds:[],supportSeller:''};
localStorage.setItem('bro_guest',state.guest_id);
const fmtINR=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
const PH="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><rect width='100%25' height='100%25' fill='%23e8edf4'/><text x='50%25' y='50%25' font-size='30' fill='%236b7686' text-anchor='middle'>BRO SHOP</text></svg>";
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3200);}
function apiPath(p){const i=p.indexOf('?');const b=i<0?p:p.slice(0,i);const qs=i<0?'':p.slice(i);const s=b.split('/').filter(Boolean);if(s[0]!=='api'||s.length<=2)return p;const r=s.slice(1);if(r[0]==='products'&&r.length===2)return '/api/product?id='+encodeURIComponent(r[1])+qs;if(r[0]==='orders'&&r.length===3&&r[2]!=='track')return '/api/orders-action?id='+encodeURIComponent(r[1])+'&act='+encodeURIComponent(r[2])+qs;if(r[0]==='store'&&r.length===2)return '/api/store?id='+encodeURIComponent(r[1])+qs;if(r[0]==='product-reviews'&&r.length===2)return '/api/product-reviews?id='+encodeURIComponent(r[1])+qs;if(r[0]==='addresses'&&r.length===2)return '/api/addresses-delete?id='+encodeURIComponent(r[1])+qs;if(r[0]==='seller'&&r[1]==='products'&&r.length===3)return '/api/seller-products?id='+encodeURIComponent(r[2])+qs;if(r[0]==='seller'&&r[1]==='products'&&r.length===4)return '/api/seller-products?id='+encodeURIComponent(r[2])+'&act='+encodeURIComponent(r[3])+qs;if(r[0]==='seller'&&r.length===3&&['shipments','returns','coupons','reviews','staff','tickets'].includes(r[1]))return '/api/seller-'+r[1]+'?id='+encodeURIComponent(r[2])+(qs.startsWith('?')?'&'+qs.slice(1):qs);return '/api/'+r.join('-')+qs;}
async function api(path,opts={}){
  path=apiPath(path);
  const r=await fetch(path,{method:opts.method||'GET',headers:{'content-type':'application/json',...(state.token?{authorization:'Bearer '+state.token}:{}),'x-guest-id':state.guest_id},body:opts.body?JSON.stringify(opts.body):undefined});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.error||'Something went wrong ('+r.status+').'); return j;
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function syncNav(){
  const na=$('#navAccount'); if(na) na.textContent=state.user?('Hi, '+(state.user.name||state.user.email).split(' ')[0]):'Sign in';
  const ad=$('#navAdmin'); if(ad) ad.classList.toggle('hidden',!(state.user&&state.user.role==='admin'));
  const se=$('#navSeller'); if(se) se.classList.toggle('hidden',!(state.user&&(state.user.role==='seller'||state.user.role==='admin')));
}
async function loadCats(){
  const cats=await api('/api/categories').catch(()=>[]);
  $('#cats').innerHTML=`<button class="${!state.cat?'on':''}" onclick="setCat('')">All</button>`+cats.map(c=>`<button class="${state.cat===c.slug?'on':''}" onclick="setCat('${c.slug}')">${esc(c.name)}</button>`).join('');
}
function setCat(c){state.cat=c;state.page=1;loadCats();go(state.view==='home'?'shop':state.view);}
function hideSuggest(){const s=$('#suggest'); if(s) s.classList.add('hidden');}
function saveSearch(q){try{let a=JSON.parse(localStorage.getItem('bro_searches')||'[]');a=[q,...a.filter(x=>x!==q)].slice(0,6);localStorage.setItem('bro_searches',JSON.stringify(a));}catch(e){}}
function applySearch(){state.q=$('#q').value.trim();state.page=1;if(state.q)saveSearch(state.q);hideSuggest();go('shop');}
function pickSuggest(term){const q=$('#q');q.value=term;applySearch();}
let _sgT=null;
async function showSuggest(){
  const box=$('#suggest'); if(!box) return;
  const q=($('#q')?.value||'').trim();
  let html='';
  try{const rec=JSON.parse(localStorage.getItem('bro_searches')||'[]'); if(rec.length) html+=`<h5>Recent searches</h5>`+rec.map(r=>`<button class="sg" onclick="pickSuggest('${esc(r)}')">🕐 ${esc(r)}</button>`).join('');}catch(e){}
  html+=`<h5>Popular right now</h5>`+['Fashion','Electronics','Home essentials','Beauty','Free shipping over ₹499'].map(t=>`<button class="sg" onclick="${t.startsWith('Free')?"go('coupons')":`pickSuggest('${esc(t)}')`}">🔥 ${esc(t)}</button>`).join('');
  box.innerHTML=html; box.classList.remove('hidden');
  if(q.length>=2){
    clearTimeout(_sgT);
    _sgT=setTimeout(async()=>{
      try{const d=await api('/api/products?q='+encodeURIComponent(q)+'&per=6'); if(d.items&&d.items.length){box.innerHTML=`<h5>Products</h5>`+d.items.map(p=>`<button class="sgrow" onclick="hideSuggest();go('product','${p.id}')"><img src="${esc(p.image||PH)}" alt=""><span><b>${esc(p.title)}</b><br>${fmtINR(p.price)}</span></button>`).join('')+html; box.classList.remove('hidden');}}catch(e){}
    },250);
  }
}
document.addEventListener('click',e=>{if(!e.target.closest('.search'))hideSuggest();});
document.addEventListener('input',e=>{if(e.target.id==='q')showSuggest();});
async function refreshCartCount(){try{const c=await api('/api/cart?guest_id='+state.guest_id);state.cart=c.items||[];$('#cartCount').textContent=state.cart.reduce((a,i)=>a+i.qty,0);}catch(e){}}
async function loadWishIds(){if(!state.user){state.wishIds=[];return;}try{const d=await api('/api/wishlist/items');state.wishIds=(d.items||[]).map(x=>x.id);}catch(e){state.wishIds=[];}}
const NAVMAP={home:'home',shop:'categories',categories:'categories',product:'categories',reviews:'categories',store:'categories',wishlist:'wishlist',orders:'orders','order-detail':'orders','order-success':'orders',chat:'orders',account:'account',addresses:'account',coupons:'account',returns:'account',settings:'account',support:'account',ticket:'account',auth:'account'};
function go(view,arg){
  state.view=view; state.arg=arg||''; hideSuggest();
  document.body.classList.remove('hassticky');
  document.querySelectorAll('.bnav button').forEach(b=>b.classList.toggle('on',b.dataset.nav===NAVMAP[view]));
  const app=$('#app'); app.focus({preventScroll:true}); window.scrollTo({top:0});
  ({home:vHome,shop:vShop,categories:vCategories,product:()=>vProduct(arg),reviews:()=>vReviews(arg),cart:vCart,checkout:vCheckout,'order-success':()=>vOrderSuccess(arg),orders:vOrders,'order-detail':()=>vOrderDetail(arg),chat:()=>vChat(arg),wishlist:vWishlist,auth:vAuth,account:vAccount,addresses:vAddresses,coupons:vCoupons,returns:vReturnsList,support:vSupport,ticket:()=>vTicket(arg),settings:vSettings,store:()=>vStore(arg),page:()=>vPage(arg),notfound:vNotfound,seller:vSeller,'seller-apply':vSellerApply,admin:vAdmin}[view]||vHome)();
}
function starsHTML(r,count){const n=Math.round(r||0);return `<span class="stars">${'★'.repeat(Math.max(0,Math.min(5,n)))}${'☆'.repeat(5-Math.max(0,Math.min(5,n)))} <span>${r?Number(r).toFixed(1):'No rating'}${count!==undefined?` (${count})`:''}</span></span>`;}
function stockBadge(p){return p.stock>0?`<span class="badge">In stock${p.stock<=5?` · only ${p.stock} left`:''}</span>`:`<span class="badge bad">Out of stock</span>`;}
function card(p){
  const off=p.discount_pct||(p.compare_at&&p.compare_at>p.price?Math.round((1-p.price/p.compare_at)*100):0);
  const wished=state.wishIds.includes(p.id);
  const seller=p.seller_id?`<button class="tag" style="border:0;cursor:pointer" onclick="event.stopPropagation();go('store','${p.seller_id}')">Sold by ${esc(p.seller_name||'Seller')}</button>`:`<span class="tag">BRO SHOP</span>`;
  return `<article class="card"><div class="imgwrap"><img class="ph" src="${esc(p.image||PH)}" alt="${esc(p.title)}" loading="lazy" onclick="go('product','${p.id}')" style="cursor:pointer">
  ${off?`<span class="offbadge">-${off}%</span>`:''}
  <button class="wishbtn ${wished?'on':''}" aria-label="Wishlist" onclick="toggleWish('${p.id}',this)">${wished?'♥':'♡'}</button></div>
  <div class="b"><span class="tag">${esc(p.category||'')}</span> ${seller}
  <h3 onclick="go('product','${p.id}')" style="cursor:pointer">${esc(p.title)}</h3>
  ${p.rating?starsHTML(p.rating,p.review_count||0):`<span class="sellerline">New product</span>`}
  <div class="price">${fmtINR(p.price)} ${p.compare_at&&p.compare_at>p.price?`<span class="old">${fmtINR(p.compare_at)}</span> <span class="off">${off}% off</span>`:''}</div>
  <p>${stockBadge(p)}</p>
  <div class="row"><button class="btn ghost" onclick="go('product','${p.id}')">View</button>
  <button class="btn orange" ${p.stock<=0?'disabled':''} onclick="addToCart('${p.id}')">Add to Bag</button></div></div></article>`;
}
async function addToCart(id,qty=1){try{await api('/api/cart/add',{method:'POST',body:{product_id:id,qty,guest_id:state.guest_id}});await refreshCartCount();toast('Added to bag.');}catch(e){toast(state.user?e.message:'Sign in to add to bag.');}}
function catIcon(slug,name){const s=((slug||'')+' '+(name||'')).toLowerCase();if(s.includes('fashion')||s.includes('cloth'))return'👗';if(s.includes('electr')||s.includes('mobile')||s.includes('phone'))return'📱';if(s.includes('home'))return'🏠';if(s.includes('beauty'))return'💄';if(s.includes('shoe'))return'👟';if(s.includes('grocery')||s.includes('food'))return'🛒';if(s.includes('sport'))return'🏏';if(s.includes('toy')||s.includes('kid'))return'🧸';if(s.includes('jewel'))return'💎';return'🛍️';}
function skeleton(n=6){return `<div class="grid">${'<div class=\'skel\'></div>'.repeat(n)}</div>`;}
function emptyState(icon,title,sub,btnLabel,onclick){return `<div class="panel empty"><span class="ei">${icon}</span><h3>${title}</h3><p style="color:var(--muted)">${sub}</p>${btnLabel?`<button class="btn orange" onclick="${onclick}">${btnLabel}</button>`:''}</div>`;}
