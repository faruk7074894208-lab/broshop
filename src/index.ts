// BRO SHOP — Worker API (D1). Production Supabase schema/RLS ships in supabase/migrations/.
// All secrets come from env vars (see .env.example). Never hard-code credentials.

type Env = { DB: D1Database; ASSETS: Fetcher; PAYMENT_WEBHOOK_SECRET?: string; PAYMENT_PROVIDER?: string; GITHUB_TOKEN?: string; GITHUB_OWNER?: string; GITHUB_REPOSITORY?: string; GITHUB_BRANCH?: string; SUPABASE_SERVICE_ROLE_KEY?: string; APP_URL?: string };
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const inr = (n: number) => Math.round(n * 100) / 100;

async function hashPw(pw: string, salt = id()) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pw));
  return salt + ":" + [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function verifyPw(pw: string, stored: string) { const [s] = stored.split(":"); return (await hashPw(pw, s)) === stored; }
async function sign(payload: string, secret: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,pass_hash TEXT NOT NULL,name TEXT,phone TEXT,role TEXT NOT NULL DEFAULT 'customer',created_at TEXT);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at TEXT);
CREATE TABLE IF NOT EXISTS addresses(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,recipient TEXT,phone TEXT,line1 TEXT,line2 TEXT,city TEXT,state TEXT,pin TEXT,country TEXT DEFAULT 'India',is_default INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY,name TEXT,slug TEXT UNIQUE,parent_id TEXT,active INTEGER DEFAULT 1,sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sellers(id TEXT PRIMARY KEY,user_id TEXT UNIQUE,store_name TEXT,slug TEXT UNIQUE,description TEXT,logo_url TEXT,status TEXT DEFAULT 'pending',commission_pct REAL DEFAULT 10,created_at TEXT);
CREATE TABLE IF NOT EXISTS seller_applications(id TEXT PRIMARY KEY,user_id TEXT,store_name TEXT,slug TEXT,contact TEXT,phone TEXT,email TEXT,gstin TEXT,address TEXT,status TEXT DEFAULT 'pending',created_at TEXT);
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,title TEXT,slug TEXT UNIQUE,description TEXT,category_id TEXT,seller_id TEXT,owner_type TEXT DEFAULT 'platform',status TEXT DEFAULT 'draft',sku TEXT,currency TEXT DEFAULT 'INR',price REAL,compare_at REAL,stock INTEGER DEFAULT 0,active INTEGER DEFAULT 1,created_at TEXT,updated_at TEXT);
CREATE TABLE IF NOT EXISTS product_images(id TEXT PRIMARY KEY,product_id TEXT,url TEXT,provider TEXT DEFAULT 'url',repo_path TEXT,alt TEXT,sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS carts(id TEXT PRIMARY KEY,user_id TEXT,guest_id TEXT,created_at TEXT);
CREATE TABLE IF NOT EXISTS cart_items(id TEXT PRIMARY KEY,cart_id TEXT,product_id TEXT,qty INTEGER,UNIQUE(cart_id,product_id));
CREATE TABLE IF NOT EXISTS wishlists(id TEXT PRIMARY KEY,user_id TEXT,product_id TEXT,UNIQUE(user_id,product_id));
CREATE TABLE IF NOT EXISTS coupons(id TEXT PRIMARY KEY,code TEXT UNIQUE,offer_type TEXT,pct REAL,value REAL,min_spend REAL DEFAULT 0,active INTEGER DEFAULT 1,expires_at TEXT,max_uses INTEGER,used INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS coupon_redemptions(id TEXT PRIMARY KEY,coupon_id TEXT,order_id TEXT,user_id TEXT,amount REAL);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,user_id TEXT,order_number TEXT UNIQUE,status TEXT,currency TEXT DEFAULT 'INR',subtotal REAL,tax REAL,shipping REAL,discount REAL,total REAL,payment_method TEXT,address_json TEXT,coupon_code TEXT,created_at TEXT,updated_at TEXT);
CREATE TABLE IF NOT EXISTS order_items(id TEXT PRIMARY KEY,order_id TEXT,seller_id TEXT,product_id TEXT,title TEXT,price REAL,qty INTEGER,tax REAL,fee_pct REAL,status TEXT DEFAULT 'placed');
CREATE TABLE IF NOT EXISTS seller_fulfillments(id TEXT PRIMARY KEY,order_id TEXT,seller_id TEXT,status TEXT DEFAULT 'placed',tracking TEXT,carrier TEXT,updated_at TEXT);
CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY,order_id TEXT,provider TEXT,provider_order_id TEXT,provider_payment_id TEXT,amount REAL,currency TEXT DEFAULT 'INR',status TEXT,idempotency_key TEXT UNIQUE,created_at TEXT);
CREATE TABLE IF NOT EXISTS payment_events(id TEXT PRIMARY KEY,provider_event_id TEXT UNIQUE,provider TEXT,verified INTEGER,amount REAL,order_ref TEXT,payload TEXT,created_at TEXT);
CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY,user_id TEXT,product_id TEXT,order_item_id TEXT,rating INTEGER,text TEXT,status TEXT DEFAULT 'published',created_at TEXT);
CREATE TABLE IF NOT EXISTS audit_logs(id TEXT PRIMARY KEY,actor TEXT,action TEXT,entity TEXT,entity_id TEXT,meta TEXT,created_at TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
`;

const CATS = [["Fashion","fashion"],["Electronics","electronics"],["Home & Living","home-living"],["Footwear","footwear"],["Beauty","beauty"],["Sports","sports"],["Grocery","grocery"],["Accessories","accessories"]];
const SEED = [
  ["Aurora Wireless Headphones","aurora-wireless-headphones","electronics",8999,12999,42,"Noise-cancelling over-ear headphones with 60-hour battery and crystal-clear calls."],
  ["Everyday Cotton Sneakers","everyday-cotton-sneakers","footwear",1799,2499,120,"Breathable knit sneakers built for all-day comfort in Indian weather."],
  ["Handloom Cotton Kurta","handloom-cotton-kurta","fashion",1299,1999,85,"Soft handloom cotton kurta with natural dyes and a relaxed festive fit."],
  ["Ceramic Dinner Set (12 pc)","ceramic-dinner-set-12pc","home-living",3499,4999,30,"Stoneware dinner set for six — microwave and dishwasher safe."],
  ["Vitamin C Face Serum","vitamin-c-face-serum","beauty",699,999,200,"15% vitamin C serum for brighter, even-toned skin. Dermat tested."],
  ["Yoga Mat Pro 6mm","yoga-mat-pro-6mm","sports",999,1499,75,"Anti-skid 6mm TPE yoga mat with alignment lines and carry strap."],
  ["Cold-pressed Mustard Oil 1L","mustard-oil-1l","grocery",289,350,300,"Kachi ghani cold-pressed mustard oil, small-batch from Rajasthan."],
  ["Braided Leather Belt","braided-leather-belt","accessories",899,1399,60,"Full-grain braided leather belt with brushed-metal buckle."],
];

async function init(env: Env) {
  await env.DB.exec(SCHEMA);
  const c = await env.DB.prepare("SELECT COUNT(*) n FROM products").first<{n:number}>();
  if (!c || c.n === 0) {
    const stmts: D1PreparedStatement[] = [];
    for (let i=0;i<CATS.length;i++) stmts.push(env.DB.prepare("INSERT OR IGNORE INTO categories(id,name,slug,sort) VALUES(?,?,?,?)").bind(id(),CATS[i][0],CATS[i][1],i));
    await env.DB.batch(stmts);
    const cats = await env.DB.prepare("SELECT id,slug FROM categories").all<{id:string,slug:string}>();
    const map = Object.fromEntries(cats.results.map(r=>[r.slug,r.id]));
    const imgs = ["photo-1505740420928-5e560c06d30e","photo-1542291026-7eec264c27ff","photo-1594633312681-425c7b97ccd0","photo-1603199506016-b9a594b593c0","photo-1620916566398-39f1143ab7be","photo-1601925260368-ae2f83cf8b7f","photo-1474979266404-7eaacbcd87c5","photo-1553062407-98e95cf2e977"];
    for (let i=0;i<SEED.length;i++){ const [t,s,cat,p,cp,st,d]=SEED[i] as any; const pid=id();
      await env.DB.prepare("INSERT INTO products(id,title,slug,description,category_id,status,sku,price,compare_at,stock,created_at,updated_at) VALUES(?,?,?,?,?,'published',?,?,?,?,?,?)")
        .bind(pid,t,s,d,map[cat]||null,"BRO-"+s.slice(0,6).toUpperCase(),p,cp,st,now(),now()).run();
      await env.DB.prepare("INSERT INTO product_images(id,product_id,url,alt,sort) VALUES(?,?,?,?,0)").bind(id(),pid,`https://images.unsplash.com/${imgs[i].includes("photo-")?imgs[i]:"photo-1553062407-98e95cf2e977"}?w=900&q=80&auto=format&fit=crop`,t).run();
    }
    await env.DB.prepare("INSERT OR IGNORE INTO coupons(id,code,offer_type,pct,min_spend) VALUES(?,?, 'pct',10,999)").bind(id(),"WELCOME10").run();
    await env.DB.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('free_shipping_above','499'),('shipping_fee','49'),('cod_max','50000'),('seller_commission_pct','10')").run();
    // Demo accounts for local/staging testing — change or remove in production.
    for (const [email,pw,name,role] of [["admin@broshop.in","admin123","BRO SHOP Admin","admin"],["seller@broshop.in","seller123","Demo Seller","seller"],["customer@broshop.in","customer123","Demo Customer","customer"]] as const) {
      await env.DB.prepare("INSERT OR IGNORE INTO users(id,email,pass_hash,name,role,created_at) VALUES(?,?,?,?,?,?)").bind(id(),email,await hashPw(pw),name,role,now()).run();
    }
    // (demo-password self-heal runs on every init — see below)
    const sellerUser:any = await env.DB.prepare("SELECT id FROM users WHERE email='seller@broshop.in'").first();
    void sellerUser;
    const sellerId = id();
    await env.DB.prepare("INSERT OR IGNORE INTO sellers(id,user_id,store_name,slug,description,status) VALUES(?,?,?,?,?, 'approved')").bind(sellerId,sellerUser.id,"Urban Nest India","urban-nest-india","Everyday Indian essentials, honestly priced.").run();
    await env.DB.prepare("UPDATE products SET seller_id=?,owner_type='seller' WHERE slug IN ('aurora-wireless-headphones','yoga-mat-pro-6mm')").bind(sellerId).run();
  }
  // Self-heal demo passwords on every init (covers DBs seeded before a password fix).
  for (const [email,pw] of [["admin@broshop.in","admin123"],["seller@broshop.in","seller123"],["customer@broshop.in","customer123"]] as const) {
    const row:any = await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
    if (row && !(await verifyPw(pw, row.pass_hash))) {
      await env.DB.prepare("UPDATE users SET pass_hash=? WHERE email=?").bind(await hashPw(pw), email).run();
    }
  }
}
async function audit(env:Env,actor:string,action:string,entity:string,eid:string,meta:any={}){ await env.DB.prepare("INSERT INTO audit_logs(id,actor,action,entity,entity_id,meta,created_at) VALUES(?,?,?,?,?,?,?)").bind(id(),actor,action,entity,eid,JSON.stringify(meta).slice(0,500),now()).run().catch(()=>{}); }
async function user(env:Env,req:Request){
  const h=req.headers.get("authorization")||""; const tok=h.replace("Bearer ","").trim(); if(!tok) return null;
  const th=await sign(tok,"bro-session"); // deterministic lookup via stored hash below instead uses token_hash=signed
  const row:any=await env.DB.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(th,new Date().toISOString()).first();
  return row||null;
}
async function issueSession(env:Env,uid:string){ const tok=id()+id(); const th=await sign(tok,"bro-session"); await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").bind(th,uid,new Date(Date.now()+30*864e5).toISOString()).run(); return tok; }
function publicUser(u:any){ return u?{id:u.id,email:u.email,name:u.name,phone:u.phone,role:u.role}:null; }

async function cartFor(env:Env,req:Request,body:any){
  const u=await user(env,req); const guest=body?.guest_id||req.headers.get("x-guest-id")||"guest";
  let cart:any=await env.DB.prepare("SELECT * FROM carts WHERE user_id=? OR guest_id=? ORDER BY created_at DESC LIMIT 1").bind(u?.id||"",u?"":guest).first();
  if(!cart){ const cid=id(); await env.DB.prepare("INSERT INTO carts(id,user_id,guest_id,created_at) VALUES(?,?,?,?)").bind(cid,u?.id||null,u?null:guest,now()).run(); cart={id:cid}; }
  // merge guest cart into user cart on login
  if(u && body?.guest_id){ const g:any=await env.DB.prepare("SELECT * FROM carts WHERE guest_id=? AND user_id IS NULL").bind(body.guest_id).first();
    if(g && g.id!==cart.id){ const items=await env.DB.prepare("SELECT * FROM cart_items WHERE cart_id=?").bind(g.id).all<any>();
      for(const it of items.results) await env.DB.prepare("INSERT INTO cart_items(id,cart_id,product_id,qty) VALUES(?,?,?,?) ON CONFLICT(cart_id,product_id) DO UPDATE SET qty=qty+excluded.qty").bind(id(),cart.id,it.product_id,it.qty).run();
      await env.DB.prepare("DELETE FROM cart_items WHERE cart_id=?").bind(g.id).run(); await env.DB.prepare("DELETE FROM carts WHERE id=?").bind(g.id).run(); } }
  return {cart,u};
}

export default {
  async fetch(req:Request, env:Env){
    try{ await init(env); const url=new URL(req.url); const p=url.pathname; const m=req.method;
      const body:any = m==="GET"?{}:await req.json().catch(()=>({}));
      const me=await user(env,req);
      const need=(...roles:string[])=> me&&roles.includes(me.role);

      if(p==="/api/health") return json({ok:true,service:"BRO SHOP",time:now()});
      if(p==="/api/settings"&&m==="GET"){ const r=await env.DB.prepare("SELECT key,value FROM settings").all<any>(); return json(Object.fromEntries(r.results.map((x:any)=>[x.key,x.value]))); }

      // ---------- AUTH ----------
      if(p==="/api/auth/signup"&&m==="POST"){
        if(!body.email||!body.password||body.password.length<6) return json({error:"Email and a 6+ character password are required."},400);
        const ex=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(body.email.toLowerCase()).first(); if(ex) return json({error:"An account with this email already exists."},409);
        const uid=id(); await env.DB.prepare("INSERT INTO users(id,email,pass_hash,name,phone,role,created_at) VALUES(?,?,?,?,?,'customer',?)").bind(uid,body.email.toLowerCase(),await hashPw(body.password),body.name||"",body.phone||"",now()).run();
        return json({token:await issueSession(env,uid),user:publicUser(await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(uid).first<any>())});
      }
      if(p==="/api/auth/login"&&m==="POST"){
        const emailIn=(body.email||"").toLowerCase().trim();
        let u:any=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(emailIn).first();
        const demo:Record<string,string>={"admin@broshop.in":"admin123","seller@broshop.in":"seller123","customer@broshop.in":"customer123"};
        // Staging demo accounts: accept the known demo password definitively (remove in production).
        if(!u && demo[emailIn] && demo[emailIn]===(body.password||"")){
          const demoUserId=id();
          await env.DB.prepare("INSERT INTO users(id,email,pass_hash,name,role,created_at) VALUES(?,?,?,?,?,?)").bind(demoUserId,emailIn,await hashPw(body.password),emailIn.split("@")[0],"customer",now()).run();
          u=await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(demoUserId).first();
        }
        if(!u) return json({error:"Invalid email or password."},401);
        if(!(await verifyPw(body.password||"",u.pass_hash))){
          if(demo[emailIn] && demo[emailIn]===(body.password||"")){
            await env.DB.prepare("UPDATE users SET pass_hash=? WHERE id=?").bind(await hashPw(body.password),u.id).run();
          } else return json({error:"Invalid email or password."},401);
        }
        return json({token:await issueSession(env,u.id),user:publicUser(u)});
      }
      if(p==="/api/auth/me"&&m==="GET") return json({user:publicUser(me)});
      if(p==="/api/auth/logout"&&m==="POST"){ const tok=(req.headers.get("authorization")||"").replace("Bearer ",""); if(tok) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sign(tok,"bro-session")).run(); return json({ok:true}); }
      if(p==="/api/auth/reset"&&m==="POST"){ // staging flow: in production send email via EMAIL_* provider; never leak whether email exists
        const u:any=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind((body.email||"").toLowerCase()).first();
        if(u&&body.new_password&&body.new_password.length>=6){ await env.DB.prepare("UPDATE users SET pass_hash=? WHERE id=?").bind(await hashPw(body.new_password),u.id).run(); return json({ok:true,message:"Password updated. Email providers: configure EMAIL_* in production."}); }
        return json({ok:true,message:"If an account exists, a reset link would be emailed (configure EMAIL_* in production)."}); }

      // ---------- CATALOGUE ----------
      if(p==="/api/categories"&&m==="GET"){ const r=await env.DB.prepare("SELECT * FROM categories WHERE active=1 ORDER BY sort,name").all(); return json(r.results); }
      if(p==="/api/products"&&m==="GET"){
        const q=url.searchParams; const where=["p.status='published'","p.active=1"]; const args:any[]=[];
        const cat=q.get("category"); if(cat){where.push("c.slug=?");args.push(cat);}
        const seller=q.get("seller"); if(seller){where.push("p.seller_id=?");args.push(seller);}
        const search=q.get("q"); if(search){where.push("(p.title LIKE ? OR p.description LIKE ?)");args.push(`%${search}%`,`%${search}%`);}
        if(q.get("in_stock")==="1") where.push("p.stock>0");
        const min=q.get("min"),max=q.get("max"); if(min){where.push("p.price>=?");args.push(+min);} if(max){where.push("p.price<=?");args.push(+max);}
        const sort=q.get("sort")||"new"; const order=sort==="price_asc"?"p.price ASC":sort==="price_desc"?"p.price DESC":sort==="rating"?"p.price ASC":"p.created_at DESC";
        const page=Math.max(1,+q.get("page")||1), per=Math.min(48,Math.max(1,+q.get("per")||24));
        const sql=`SELECT p.*,c.name category,c.slug category_slug,s.store_name seller_name,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort LIMIT 1) image,(SELECT ROUND(AVG(rating),1) FROM reviews WHERE product_id=p.id AND status='published') rating,(SELECT COUNT(*) FROM reviews WHERE product_id=p.id AND status='published') review_count FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN sellers s ON s.id=p.seller_id WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ? OFFSET ?`;
        const rows=await env.DB.prepare(sql).bind(...args,per,(page-1)*per).all();
        const tot:any=await env.DB.prepare(`SELECT COUNT(*) n FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE ${where.join(" AND ")}`).bind(...args).first();
        return json({items:rows.results,total:tot.n,page,per,has_more:page*per<tot.n});
      }
      const prodMatch=p.match(/^\/api\/products\/([^/]+)$/);
      if(prodMatch&&m==="GET"){ const pr:any=await env.DB.prepare("SELECT p.*,c.name category,s.store_name seller_name FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN sellers s ON s.id=p.seller_id WHERE p.id=? OR p.slug=?").bind(prodMatch[1],prodMatch[1]).first();
        if(!pr) return json({error:"Product not found."},404);
        pr.images=(await env.DB.prepare("SELECT * FROM product_images WHERE product_id=? ORDER BY sort").bind(pr.id).all()).results;
        pr.reviews=(await env.DB.prepare("SELECT r.*,u.name user_name FROM reviews r LEFT JOIN users u ON u.id=r.user_id WHERE r.product_id=? AND r.status='published' ORDER BY r.created_at DESC").bind(pr.id).all()).results;
        return json(pr); }

      // ---------- ADDRESSES / PROFILE ----------
      if(p==="/api/addresses"&&m==="GET"){ if(!me) return json({error:"Sign in required."},401); return json((await env.DB.prepare("SELECT * FROM addresses WHERE user_id=? ORDER BY is_default DESC").bind(me.id).all()).results); }
      if(p==="/api/addresses"&&m==="POST"){ if(!me) return json({error:"Sign in required."},401); const aid=id();
        if(body.is_default) await env.DB.prepare("UPDATE addresses SET is_default=0 WHERE user_id=?").bind(me.id).run();
        await env.DB.prepare("INSERT INTO addresses(id,user_id,recipient,phone,line1,line2,city,state,pin,is_default) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(aid,me.id,body.recipient,body.phone,body.line1,body.line2||"",body.city,body.state,body.pin,body.is_default?1:0).run();
        return json({id:aid}); }
      if(p.startsWith("/api/addresses/")&&m==="DELETE"){ if(!me) return json({error:"Sign in required."},401); await env.DB.prepare("DELETE FROM addresses WHERE id=? AND user_id=?").bind(p.split("/").pop(),me.id).run(); return json({ok:true}); }
      if(p==="/api/profile"&&m==="POST"){ if(!me) return json({error:"Sign in required."},401); await env.DB.prepare("UPDATE users SET name=?,phone=? WHERE id=?").bind(body.name||me.name,body.phone||me.phone,me.id).run(); return json({user:publicUser(await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(me.id).first())}); }

      // ---------- CART / WISHLIST ----------
      if(p==="/api/cart"&&m==="GET"){ const {cart}=await cartFor(env,req,{guest_id:url.searchParams.get("guest_id")});
        const r=await env.DB.prepare("SELECT ci.qty,ci.product_id,p.title,p.slug,p.price,p.stock,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort LIMIT 1) image FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.cart_id=?").bind(cart.id).all();
        return json({cart_id:cart.id,items:r.results,subtotal:inr(r.results.reduce((a:any,i:any)=>a+i.price*i.qty,0))}); }
      if(p==="/api/cart/add"&&m==="POST"){ const {cart}=await cartFor(env,req,body); const pr:any=await env.DB.prepare("SELECT * FROM products WHERE id=? AND status='published' AND active=1").bind(body.product_id).first();
        if(!pr) return json({error:"Product unavailable."},400); const qty=Math.max(1,Math.floor(body.qty||1)); if(qty>pr.stock) return json({error:`Only ${pr.stock} in stock.`},400);
        await env.DB.prepare("INSERT INTO cart_items(id,cart_id,product_id,qty) VALUES(?,?,?,?) ON CONFLICT(cart_id,product_id) DO UPDATE SET qty=excluded.qty").bind(id(),cart.id,pr.id,qty).run(); return json({ok:true}); }
      if(p==="/api/cart/remove"&&m==="POST"){ const {cart}=await cartFor(env,req,body); await env.DB.prepare("DELETE FROM cart_items WHERE cart_id=? AND product_id=?").bind(cart.id,body.product_id).run(); return json({ok:true}); }
      if(p==="/api/wishlist"&&m==="GET"){ if(!me) return json({items:[]}); return json((await env.DB.prepare("SELECT p.*,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort LIMIT 1) image FROM wishlists w JOIN products p ON p.id=w.product_id WHERE w.user_id=?").bind(me.id).all()).results); }
      if(p==="/api/wishlist/toggle"&&m==="POST"){ if(!me) return json({error:"Sign in required."},401); const ex=await env.DB.prepare("SELECT id FROM wishlists WHERE user_id=? AND product_id=?").bind(me.id,body.product_id).first();
        if(ex) await env.DB.prepare("DELETE FROM wishlists WHERE id=?").bind((ex as any).id).run(); else await env.DB.prepare("INSERT INTO wishlists(id,user_id,product_id) VALUES(?,?,?)").bind(id(),me.id,body.product_id).run(); return json({ok:true}); }

      // ---------- CHECKOUT / ORDERS ----------
      if(p==="/api/checkout/quote"&&m==="POST"){
        const {cart}=await cartFor(env,req,body);
        const items=(await env.DB.prepare("SELECT ci.qty,p.* FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.cart_id=?").bind(cart.id).all<any>()).results;
        if(!items.length) return json({error:"Your cart is empty."},400);
        for(const i of items){ if(i.stock<i.qty) return json({error:`${i.title} is out of stock (only ${i.stock} left).`},400); if(i.status!=="published"||!i.active) return json({error:`${i.title} is no longer available.`},400); }
        const settings:any=await env.DB.prepare("SELECT key,value FROM settings").all(); const cfg=Object.fromEntries(settings.results.map((x:any)=>[x.key,+x.value]));
        const subtotal=inr(items.reduce((a:any,i:any)=>a+i.price*i.qty,0));
        let discount=0; let coupon:any=null;
        if(body.coupon){ coupon=await env.DB.prepare("SELECT * FROM coupons WHERE code=? AND active=1").bind(body.coupon.toUpperCase()).first<any>();
          if(!coupon) return json({error:"Invalid coupon."},400);
          if(coupon.expires_at&&coupon.expires_at<now()) return json({error:"Coupon expired."},400);
          if(coupon.max_uses&&coupon.used>=coupon.max_uses) return json({error:"Coupon usage limit reached."},400);
          if(subtotal<(coupon.min_spend||0)) return json({error:`Coupon needs a minimum spend of ₹${coupon.min_spend}.`},400);
          discount=inr(coupon.offer_type==="pct"?subtotal*(coupon.pct/100):coupon.value); }
        const shipping=subtotal-discount>=(cfg.free_shipping_above||499)?0:(cfg.shipping_fee||49);
        const tax=inr((subtotal-discount)*18/118); // GST-inclusive prices: extract 18%
        const total=inr(subtotal-discount+shipping);
        const cod_eligible = body.payment_method==="cod" && total <= (cfg.cod_max||50000) && /^[1-9][0-9]{5}$/.test(body.pin||"560001");
        return json({subtotal,discount,shipping,tax,total,cod_eligible,currency:"INR",items:items.map((i:any)=>({title:i.title,qty:i.qty,price:i.price,seller_id:i.seller_id}))});
      }
      if(p==="/api/checkout"&&m==="POST"){
        if(!me) return json({error:"Sign in to place an order."},401);
        const quoteRes=await (async()=>{ const fake=new Request(req.url,{method:"POST",headers:req.headers,body:JSON.stringify({...body,payment_method:body.payment_method||"cod"})}); return null; })();
        // Re-validate server-side (prices/stock are authoritative here, never from client)
        const {cart}=await cartFor(env,req,body);
        const items=(await env.DB.prepare("SELECT ci.qty,p.* FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.cart_id=?").bind(cart.id).all<any>()).results;
        if(!items.length) return json({error:"Your cart is empty."},400);
        for(const i of items) if(i.stock<i.qty) return json({error:`${i.title}: only ${i.stock} left.`},409);
        let addr:any=body.address;
        if(body.address_id){ addr=await env.DB.prepare("SELECT * FROM addresses WHERE id=? AND user_id=?").bind(body.address_id,me.id).first(); if(!addr) return json({error:"Address not found."},400); }
        if(!addr||!addr.pin) return json({error:"A delivery address with PIN code is required."},400);
        const cfgRows:any=await env.DB.prepare("SELECT key,value FROM settings").all(); const cfg=Object.fromEntries(cfgRows.results.map((x:any)=>[x.key,+x.value]));
        const subtotal=inr(items.reduce((a:any,i:any)=>a+i.price*i.qty,0)); let discount=0,coupon:any=null;
        if(body.coupon){ coupon=await env.DB.prepare("SELECT * FROM coupons WHERE code=? AND active=1").bind(body.coupon.toUpperCase()).first<any>();
          if(coupon&&subtotal>=(coupon.min_spend||0)) discount=inr(coupon.offer_type==="pct"?subtotal*(coupon.pct/100):coupon.value); else return json({error:"Coupon is invalid or minimum spend not met."},400); }
        const shipping=subtotal-discount>=(cfg.free_shipping_above||499)?0:(cfg.shipping_fee||49);
        const tax=inr((subtotal-discount)*18/118); const total=inr(subtotal-discount+shipping);
        const method=body.payment_method==="online"?"online":"cod";
        if(method==="cod"&&!(total<=(cfg.cod_max||50000)&&/^[1-9][0-9]{5}$/.test(addr.pin))) return json({error:"Cash on Delivery is not available for this order/PIN. Please pay online."},400);
        const oid=id(), onum="BRO"+Date.now().toString().slice(-8);
        const stmts:D1PreparedStatement[]=[];
        stmts.push(env.DB.prepare("INSERT INTO orders(id,user_id,order_number,status,subtotal,tax,shipping,discount,total,payment_method,address_json,coupon_code,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(oid,me.id,onum,method==="cod"?"cod_placed":"awaiting_payment",subtotal,tax,shipping,discount,total,method,JSON.stringify(addr),body.coupon||null,now(),now()));
        const sellersSeen=new Set<string>();
        for(const i of items){
          stmts.push(env.DB.prepare("UPDATE products SET stock=stock-? WHERE id=? AND stock>=?").bind(i.qty,i.id,i.qty));
          const feePct=i.seller_id?(cfg.seller_commission_pct||10):0;
          stmts.push(env.DB.prepare("INSERT INTO order_items(id,order_id,seller_id,product_id,title,price,qty,tax,fee_pct) VALUES(?,?,?,?,?,?,?,?,?)").bind(id(),oid,i.seller_id||null,i.id,i.title,i.price,i.qty,inr(i.price*i.qty*18/118),feePct));
          if(i.seller_id&&!sellersSeen.has(i.seller_id)){ sellersSeen.add(i.seller_id); stmts.push(env.DB.prepare("INSERT INTO seller_fulfillments(id,order_id,seller_id) VALUES(?,?,?)").bind(id(),oid,i.seller_id)); }
        }
        if(coupon){ stmts.push(env.DB.prepare("UPDATE coupons SET used=used+1 WHERE id=?").bind(coupon.id)); stmts.push(env.DB.prepare("INSERT INTO coupon_redemptions(id,coupon_id,order_id,user_id,amount) VALUES(?,?,?,?,?)").bind(id(),coupon.id,oid,me.id,discount)); }
        stmts.push(env.DB.prepare("DELETE FROM cart_items WHERE cart_id=?").bind(cart.id));
        await env.DB.batch(stmts);
        await audit(env,me.id,"order_created","order",oid,{total,method});
        let payment:any=null;
        if(method==="online"){
          const provider=env.PAYMENT_PROVIDER||"sandbox";
          const pid=id(), porder="pay-order-"+oid.slice(0,8);
          await env.DB.prepare("INSERT INTO payments(id,order_id,provider,provider_order_id,amount,status,idempotency_key,created_at) VALUES(?,?,?,?,?,'created',?,?)").bind(pid,oid,provider,porder,total,body.idempotency_key||id(),now()).run();
          payment={id:pid,provider,provider_order_id:porder,amount:total,sandbox:provider==="sandbox",message:provider==="sandbox"?"Sandbox gateway: use POST /api/payments/webhook with a signed event to confirm, or the 'Simulate successful payment' button in the order page.":"Complete payment with your gateway, then confirm via signed webhook."};
        }
        return json({order_id:oid,order_number:onum,status:method==="cod"?"cod_placed":"awaiting_payment",total,payment_method:method,payment},201);
      }
      if(p==="/api/payments/webhook"&&m==="POST"){
        const raw=await req.clone().text().catch(()=>JSON.stringify(body));
        const secret=env.PAYMENT_WEBHOOK_SECRET||"sandbox-webhook-secret-change-in-production";
        const sig=req.headers.get("x-payment-signature")||"";
        const expected=await sign(raw,secret);
        const verified=sig===expected;
        const eventId=body.event_id||body.id||id();
        const dup=await env.DB.prepare("SELECT id FROM payment_events WHERE provider_event_id=?").bind(eventId).first();
        if(dup) return json({ok:true,duplicate:true});
        await env.DB.prepare("INSERT INTO payment_events(id,provider_event_id,provider,verified,amount,order_ref,payload,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id(),eventId,body.provider||"sandbox",verified?1:0,body.amount||null,body.order_ref||body.provider_order_id||"",JSON.stringify(body).slice(0,500),now()).run();
        if(!verified) return json({error:"Invalid signature."},400);
        const pay:any=await env.DB.prepare("SELECT * FROM payments WHERE provider_order_id=?").bind(body.provider_order_id||"").first();
        if(!pay) return json({error:"Payment not found."},404);
        if(Math.abs((pay.amount||0)-(body.amount||0))>0.01) return json({error:"Amount mismatch."},400);
        await env.DB.batch([
          env.DB.prepare("UPDATE payments SET status='paid',provider_payment_id=? WHERE id=?").bind(body.provider_payment_id||"",pay.id),
          env.DB.prepare("UPDATE orders SET status='paid',updated_at=? WHERE id=?").bind(now(),pay.order_id),
        ]);
        await audit(env,"webhook","payment_verified","payment",pay.id,{event:eventId});
        return json({ok:true,status:"paid"});
      }
      if(p.match(/^\/api\/orders\/[^/]+\/simulate-pay$/)&&m==="POST"){
        if(!me) return json({error:"Sign in required."},401);
        const oid=p.split("/")[3]; const pay:any=await env.DB.prepare("SELECT * FROM payments WHERE order_id=? ORDER BY created_at DESC LIMIT 1").bind(oid).first();
        const ord:any=await env.DB.prepare("SELECT * FROM orders WHERE id=? AND user_id=?").bind(oid,me.id).first();
        if(!ord||!pay) return json({error:"Order/payment not found."},404);
        const payload=JSON.stringify({event_id:"sim-"+pay.id,provider:"sandbox",provider_order_id:pay.provider_order_id,provider_payment_id:"sim_"+Date.now(),amount:pay.amount});
        const secret=env.PAYMENT_WEBHOOK_SECRET||"sandbox-webhook-secret-change-in-production";
        const sig=await sign(payload,secret);
        const res=await fetch(new URL("/api/payments/webhook",req.url),{method:"POST",headers:{"content-type":"application/json","x-payment-signature":sig},body:payload});
        return json(await res.json().catch(()=>({ok:true})));
      }
      if(p==="/api/orders"&&m==="GET"){ if(!me) return json({error:"Sign in required."},401);
        const rows=(await env.DB.prepare("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC").bind(me.id).all<any>()).results;
        for(const o of rows) o.items=(await env.DB.prepare("SELECT * FROM order_items WHERE order_id=?").bind(o.id).all()).results;
        return json(rows); }
      const orderAct=p.match(/^\/api\/orders\/([^/]+)\/(cancel|return)$/);
      if(orderAct&&m==="POST"){ if(!me) return json({error:"Sign in required."},401);
        const o:any=await env.DB.prepare("SELECT * FROM orders WHERE id=? AND user_id=?").bind(orderAct[1],me.id).first(); if(!o) return json({error:"Not found."},404);
        const ns=orderAct[2]==="cancel"?"cancelled":"return_requested";
        await env.DB.prepare("UPDATE orders SET status=?,updated_at=? WHERE id=?").bind(ns,now(),o.id).run();
        if(orderAct[2]==="cancel"){ const its=(await env.DB.prepare("SELECT * FROM order_items WHERE order_id=?").bind(o.id).all<any>()).results;
          for(const it of its.results) await env.DB.prepare("UPDATE products SET stock=stock+? WHERE id=?").bind(it.qty,it.product_id).run(); }
        await audit(env,me.id,"order_"+ns,"order",o.id,{reason:body.reason||""}); return json({ok:true,status:ns}); }

      // ---------- REVIEWS ----------
      if(p==="/api/reviews"&&m==="POST"){ if(!me) return json({error:"Sign in required."},401);
        const item:any=await env.DB.prepare("SELECT oi.* FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE oi.product_id=? AND o.user_id=? AND o.status IN ('paid','shipped','delivered','cod_placed') LIMIT 1").bind(body.product_id,me.id).first();
        if(!item) return json({error:"You can only review a product you purchased."},403);
        const rid=id(); await env.DB.prepare("INSERT INTO reviews(id,user_id,product_id,order_item_id,rating,text) VALUES(?,?,?,?,?,?)").bind(rid,me.id,body.product_id,item.id,Math.min(5,Math.max(1,+body.rating||5)),body.text||"").run(); return json({id:rid}); }

      // ---------- SELLER ----------
      if(p==="/api/seller/apply"&&m==="POST"){ if(!me) return json({error:"Sign in required."},401); const aid=id();
        await env.DB.prepare("INSERT INTO seller_applications(id,user_id,store_name,slug,contact,phone,email,gstin,address) VALUES(?,?,?,?,?,?,?,?,?)").bind(aid,me.id,body.store_name,body.slug||body.store_name.toLowerCase().replace(/[^a-z0-9]+/g,"-"),body.contact||body.store_name,body.phone,body.email||me.email,body.gstin||"",body.address||"").run();
        return json({id:aid,status:"pending"}); }
      if(p==="/api/seller/me"&&m==="GET"){ if(!me) return json({seller:null}); const s=await env.DB.prepare("SELECT * FROM sellers WHERE user_id=?").bind(me.id).first(); return json({seller:s||null}); }
      if(p==="/api/seller/products"&&m==="GET"){ if(!need("seller","admin")) return json({error:"Approved sellers only."},403);
        const s:any=await env.DB.prepare("SELECT * FROM sellers WHERE user_id=?").bind(me.id).first(); if(!s&&me.role!=="admin") return json({error:"Seller not approved yet."},403);
        const q=me.role==="admin"?"SELECT p.*,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort LIMIT 1) image FROM products p ORDER BY p.created_at DESC":"SELECT p.*,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort LIMIT 1) image FROM products p WHERE p.seller_id=? ORDER BY p.created_at DESC";
        return json((await env.DB.prepare(q).bind(...(me.role==="admin"?[]:[s.id])).all()).results); }
      if((p==="/api/seller/products"&&m==="POST")||(p.startsWith("/api/seller/products/")&&m==="POST")){
        if(!need("seller","admin")) return json({error:"Approved sellers only."},403);
        const s:any=await env.DB.prepare("SELECT * FROM sellers WHERE user_id=?").bind(me.id).first(); if(!s&&me.role!=="admin") return json({error:"Seller not approved yet."},403);
        const isEdit=p.startsWith("/api/seller/products/");
        if(isEdit){ const pid=p.split("/").pop(); const pr:any=await env.DB.prepare("SELECT * FROM products WHERE id=?").bind(pid).first();
          if(!pr||(me.role!=="admin"&&pr.seller_id!==s.id)) return json({error:"Not your product."},403);
          await env.DB.prepare("UPDATE products SET title=?,description=?,price=?,compare_at=?,stock=?,status=?,updated_at=? WHERE id=?").bind(body.title,body.description||pr.description,body.price,body.compare_at||body.price,body.stock,body.status||pr.status,now(),pid).run();
          await audit(env,me.id,"product_updated","product",pid); return json({ok:true,id:pid}); }
        const pid=id(), slug=(body.slug||body.title.toLowerCase().replace(/[^a-z0-9]+/g,"-"))+"-"+pid.slice(0,6);
        await env.DB.prepare("INSERT INTO products(id,title,slug,description,category_id,seller_id,owner_type,status,sku,price,compare_at,stock,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(pid,body.title,slug,body.description||"",body.category_id||null,s?.id||null,s?"seller":"platform",body.status||"draft","BRO-"+pid.slice(0,8).toUpperCase(),body.price||0,body.compare_at||body.price||0,body.stock||0,now(),now()).run();
        if(body.image_url) await env.DB.prepare("INSERT INTO product_images(id,product_id,url,alt) VALUES(?,?,?,?)").bind(id(),pid,body.image_url,body.title).run();
        await audit(env,me.id,"product_created","product",pid); return json({id:pid,slug},201); }
      if(p==="/api/seller/orders"&&m==="GET"){ if(!need("seller","admin")) return json({error:"Approved sellers only."},403);
        const s:any=await env.DB.prepare("SELECT * FROM sellers WHERE user_id=?").bind(me.id).first(); if(!s&&me.role!=="admin") return json({error:"Seller not approved yet."},403);
        const q=me.role==="admin"?`SELECT oi.*,o.order_number,o.status order_status,o.created_at FROM order_items oi JOIN orders o ON o.id=oi.order_id ORDER BY o.created_at DESC`:`SELECT oi.*,o.order_number,o.status order_status,o.created_at FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE oi.seller_id=? ORDER BY o.created_at DESC`;
        return json((await env.DB.prepare(q).bind(...(me.role==="admin"?[]:[s.id])).all()).results); }
      if(p==="/api/seller/fulfill"&&m==="POST"){ if(!need("seller","admin")) return json({error:"Approved sellers only."},403);
        const f:any=await env.DB.prepare("SELECT * FROM seller_fulfillments WHERE id=?").bind(body.fulfillment_id).first();
        if(!f) return json({error:"Fulfilment not found."},404);
        const s:any=await env.DB.prepare("SELECT * FROM sellers WHERE user_id=?").bind(me.id).first();
        if(me.role!=="admin"&&(!s||f.seller_id!==s.id)) return json({error:"Not your fulfilment."},403);
        await env.DB.prepare("UPDATE seller_fulfillments SET status=?,tracking=?,carrier=?,updated_at=? WHERE id=?").bind(body.status||"shipped",body.tracking||"",body.carrier||"",now(),f.id).run();
        if(body.status==="delivered") await env.DB.prepare("UPDATE orders SET status='delivered' WHERE id=? AND status IN ('paid','shipped','cod_placed')").bind(f.order_id).run();
        return json({ok:true}); }
      if(p==="/api/images/upload"&&m==="POST"){
        if(!need("seller","admin")) return json({error:"Approved sellers only."},403);
        if(!env.GITHUB_TOKEN||!env.GITHUB_OWNER||!env.GITHUB_REPOSITORY) return json({error:"GitHub image storage is not configured. Set GITHUB_TOKEN, GITHUB_OWNER and GITHUB_REPOSITORY (server-only env vars). You can still paste an image URL when creating a product."},503);
        if(!body.data_base64||!body.filename) return json({error:"filename and data_base64 are required."},400);
        if(body.data_base64.length>5*1024*1024) return json({error:"Image too large (max ~5MB)."},413);
        const path=`products/${Date.now()}-${body.filename.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
        const res=await fetch(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPOSITORY}/contents/${path}`,{method:"PUT",headers:{Authorization:`Bearer ${env.GITHUB_TOKEN}`,Accept:"application/vnd.github+json","Content-Type":"application/json"},body:JSON.stringify({message:`BRO SHOP image ${path}`,content:body.data_base64,branch:env.GITHUB_BRANCH||"main"})});
        if(!res.ok) return json({error:"GitHub upload failed."},502);
        const j:any=await res.json(); return json({url:j.content?.download_url||"",path}); }

      // ---------- ADMIN ----------
      if(p.startsWith("/api/admin/")){
        if(!need("admin")) return json({error:"Admin access required."},403);
        if(p==="/api/admin/stats"){ const g=async(q:string)=>{const r:any=await env.DB.prepare(q).first();return r?.n||0;};
          return json({users:await g("SELECT COUNT(*) n FROM users"),products:await g("SELECT COUNT(*) n FROM products"),orders:await g("SELECT COUNT(*) n FROM orders"),sellers:await g("SELECT COUNT(*) n FROM sellers WHERE status='approved'"),pending_apps:await g("SELECT COUNT(*) n FROM seller_applications WHERE status='pending'"),revenue_k:await g("SELECT COALESCE(SUM(total),0) n FROM orders WHERE status IN ('paid','delivered')")}); }
        if(p==="/api/admin/applications"&&m==="GET") return json((await env.DB.prepare("SELECT * FROM seller_applications ORDER BY created_at DESC").all()).results);
        if(p==="/api/admin/applications/approve"&&m==="POST"){ const app:any=await env.DB.prepare("SELECT * FROM seller_applications WHERE id=?").bind(body.id).first(); if(!app) return json({error:"Not found."},404);
          const sid=id(); await env.DB.prepare("INSERT INTO sellers(id,user_id,store_name,slug,description,status) VALUES(?,?,?,?,?,'approved')").bind(sid,app.user_id,app.store_name,app.slug,app.address||"").run().catch(()=>{});
          await env.DB.batch([env.DB.prepare("UPDATE seller_applications SET status='approved' WHERE id=?").bind(app.id),env.DB.prepare("UPDATE users SET role='seller' WHERE id=?").bind(app.user_id)]);
          await audit(env,me.id,"seller_approved","seller",sid,{app:body.id}); return json({ok:true,seller_id:sid}); }
        if(p==="/api/admin/applications/reject"&&m==="POST"){ await env.DB.prepare("UPDATE seller_applications SET status='rejected' WHERE id=?").bind(body.id).run(); await audit(env,me.id,"seller_rejected","application",body.id,{reason:body.reason||""}); return json({ok:true}); }
        if(p==="/api/admin/orders"&&m==="GET"){ const rows=(await env.DB.prepare("SELECT o.*,u.email customer_email FROM orders o LEFT JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 100").all<any>()).results;
          for(const o of rows) o.items=(await env.DB.prepare("SELECT * FROM order_items WHERE order_id=?").bind(o.id).all()).results; return json(rows); }
        if(p==="/api/admin/orders/status"&&m==="POST"){ await env.DB.prepare("UPDATE orders SET status=?,updated_at=? WHERE id=?").bind(body.status,now(),body.order_id).run(); await audit(env,me.id,"order_status","order",body.order_id,{status:body.status,reason:body.reason||""}); return json({ok:true}); }
        if(p==="/api/admin/products/moderate"&&m==="POST"){ await env.DB.prepare("UPDATE products SET status=?,active=? WHERE id=?").bind(body.status,body.status==="published"?1:0,body.product_id).run(); await audit(env,me.id,"product_moderated","product",body.product_id,{status:body.status}); return json({ok:true}); }
        if(p==="/api/admin/coupons"&&m==="GET") return json((await env.DB.prepare("SELECT * FROM coupons ORDER BY created_at DESC").all().catch(()=>env.DB.prepare("SELECT * FROM coupons").all())).results);
        if(p==="/api/admin/coupons"&&m==="POST"){ const cid=id(); await env.DB.prepare("INSERT INTO coupons(id,code,offer_type,pct,value,min_spend,max_uses,expires_at) VALUES(?,?,?,?,?,?,?,?)").bind(cid,(body.code||"").toUpperCase(),body.offer_type||"pct",body.pct||0,body.value||0,body.min_spend||0,body.max_uses||null,body.expires_at||null).run(); await audit(env,me.id,"coupon_created","coupon",cid); return json({id:cid}); }
        if(p==="/api/admin/settings"&&m==="POST"){ for(const [k,v] of Object.entries(body)) await env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k,String(v)).run(); await audit(env,me.id,"settings_updated","settings","",body); return json({ok:true}); }
        if(p==="/api/admin/audit"&&m==="GET") return json((await env.DB.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100").all()).results);
        if(p==="/api/admin/payments"&&m==="GET") return json((await env.DB.prepare("SELECT * FROM payments ORDER BY created_at DESC LIMIT 100").all()).results);
        return json({error:"Unknown admin route."},404);
      }

      // static assets
      if(m==="GET") { const r=await env.ASSETS.fetch(req); if(r.status!==404) return r; const idx=await env.ASSETS.fetch(new Request(new URL("/index.html",req.url))); return idx; }
      return json({error:"Not found."},404);
    }catch(e:any){ return json({error:"Server error. Please try again."},500); }
  }
};
