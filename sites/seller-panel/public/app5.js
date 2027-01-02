function fmtDate(d){try{return new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});}catch(e){return "";}}
async function vOrderSuccess(orderNumber){
  let o=null; try{const lo=JSON.parse(localStorage.getItem("bro_last_order")||"null"); if(lo&&lo.order_number===orderNumber) o=lo;}catch(e){}
  if(!o&&state.user){try{const orders=await api("/api/orders"); o=(orders||[]).find(x=>x.order_number===orderNumber)||null;}catch(e){}}
  if(!o){$("#app").innerHTML=emptyState("🧾","Order not found","We couldn't find this order. Check My Orders.","View orders","go('orders')");return;}
  const isOnline=o.payment_method==="online";
  const paid=o.status==="paid";
  const est=new Date(Date.now()+5*24*3600*1000);
  $("#app").innerHTML=`<div class="panel empty" style="max-width:640px;margin:18px auto">
  <div class="successcheck">✓</div>
  <h1 style="margin:4px 0">${isOnline?(paid?"Payment received — order confirmed!":"Order created — payment pending"):"Order placed successfully!"}</h1>
  <p style="color:var(--muted)">${isOnline?(paid?"We verified your payment on the server. The seller will pack and ship soon.":"Your online payment has <b>not</b> been marked paid yet. It is confirmed only after the payment server verifies it — complete payment from My Orders."):"Cash on Delivery — please keep "+fmtINR(o.total||0)+" ready. The seller will pack and ship soon."}</p>
  <div style="text-align:left;margin:18px 0">
    <div class="kv"><span>Order ID</span><b>${esc(o.order_number)}</b></div>
    <div class="kv"><span>Payment</span><b>${isOnline?"Online":"Cash on Delivery"}</b></div>
    <div class="kv"><span>Status</span><b>${esc(o.status)}</b></div>
    ${o.total?`<div class="kv"><span>Total</span><b>${fmtINR(o.total)}</b></div>`:""}
    <div class="kv"><span>Estimated delivery</span><b>${est.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}</b></div>
  </div>
  <div class="row" style="justify-content:center"><button class="btn orange" onclick="go('orders')">View Orders</button>${o.order_id||o.id?`<button class="btn ghost" onclick="go('order-detail','${o.order_id||o.id}')">Track Order</button>`:""}<button class="btn ghost" onclick="go('shop')">Continue Shopping</button></div></div>`;
}
function statusBadge(s){const m={delivered:"",paid:"",cod_placed:"blue",awaiting_payment:"warn",cancelled:"bad",return_requested:"warn",returned:"warn",refunded:"warn",shipped:"blue",out_for_delivery:"blue"};return `<span class="badge ${m[s]||"blue"}">${esc(String(s||"").replace(/_/g," "))}</span>`;}
let ordersTab="all";
const ORDER_TABS=[["all","All"],["pending","Pending"],["shipped","Shipped"],["delivered","Delivered"],["cancelled","Cancelled"],["returned","Returns"]];
function orderTabMatch(o,tab){const s=o.status||"";const items=(o.items||[]).map(i=>i.fulfillment_status||i.status||"");
  if(tab==="all")return true;
  if(tab==="pending")return ["cod_placed","awaiting_payment","paid"].includes(s)||items.some(x=>["placed","confirmed","processing","ready_to_ship"].includes(x));
  if(tab==="shipped")return ["shipped","out_for_delivery","in_transit"].includes(s)||items.some(x=>["shipped","out_for_delivery","in_transit"].includes(x));
  if(tab==="delivered")return s==="delivered"||items.some(x=>x==="delivered");
  if(tab==="cancelled")return s==="cancelled"||items.some(x=>x==="cancelled");
  if(tab==="returned")return ["return_requested","returned","refunded"].includes(s)||items.some(x=>["return_requested","returned","refunded"].includes(x));
  return true;}
async function vOrders(){
  if(!state.user) return vAuth();
  const orders=await api("/api/orders").catch(()=>[]);
  const list=(orders||[]).filter(o=>orderTabMatch(o,ordersTab));
  $("#app").innerHTML=`<h1>My orders</h1>
  <div class="tabs">${ORDER_TABS.map(([k,t])=>`<button class="${ordersTab===k?"on":""}" onclick="ordersTab='${k}';vOrders()">${t}</button>`).join("")}</div>
  ${list.length?list.map(o=>`<div class="panel"><div class="row space"><b>${esc(o.order_number)}</b><span>${statusBadge(o.status)}</span></div>
  <p class="sellerline">${fmtDate(o.created_at)} · ${esc(o.payment_method==="cod"?"Cash on Delivery":"Online payment")} · Total <b>${fmtINR(o.total)}</b></p>
  ${(o.items||[]).map(i=>`<div class="kv"><span>${esc(i.title_snapshot||i.title||"Item")} × ${i.qty||1}</span><b>${fmtINR((i.price_snapshot||i.price||0)*(i.qty||1))}</b></div>`).join("")}
  <div class="row" style="margin-top:10px">
  <button class="btn orange sm" onclick="go('order-detail','${o.id}')">Track order</button>
  ${o.status==="awaiting_payment"?`<button class="btn green sm" onclick="simulatePay('${o.id}')">Pay now (sandbox demo)</button>`:""}
  ${["cod_placed","paid"].includes(o.status)?`<button class="btn ghost sm" onclick="orderAction('${o.id}','cancel')">Cancel order</button>`:""}
  <button class="btn ghost sm" onclick="printCustomerInvoice('${o.id}')">Invoice</button>
  <button class="btn ghost sm" onclick="go('chat','${o.id}')">💬 Message seller</button></div></div>`).join(""):emptyState("📦","No orders here","Orders in this tab will appear here.","Browse products","go('shop')")}`;
}
async function simulatePay(id){try{const r=await api("/api/orders/"+id+"/simulate-pay",{method:"POST",body:{}});toast(r.status==="paid"?"Payment verified (sandbox) — order paid!":"Payment attempted: "+(r.error||r.status));vOrders();}catch(e){toast(e.message);}}
async function orderAction(id,act){if(!confirm("Confirm "+act+" for this order?"))return;try{const r=await api("/api/orders/"+id+"/"+act,{method:"POST",body:{}});toast("Order "+act+": "+(r.status||"done"));if(state.view==="order-detail")vOrderDetail(state.arg);else vOrders();}catch(e){toast(e.message);}}
async function printCustomerInvoice(orderId){
  try{const d=await api("/api/orders/track?order_id="+encodeURIComponent(orderId));const o=d.order||{};const a=o.address_snapshot||{};const w=window.open("","_blank");if(!w){toast("Allow popups to print invoice.");return;}
  const rows=(d.items||[]).map(i=>`<tr><td>${esc(i.title_snapshot||i.title||"")}</td><td>${i.qty}</td><td>${fmtINR(i.price_snapshot||0)}</td><td>${fmtINR((i.price_snapshot||0)*(i.qty||0))}</td></tr>`).join("");
  w.document.write(`<html><head><title>Invoice ${esc(o.order_number||"")}</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;text-align:left}</style></head><body><h2>BRO SHOP — Order Invoice</h2><p>Order: <b>${esc(o.order_number||"")}</b> · Date: ${fmtDate(o.created_at||Date.now())}</p><p>Ship to: ${esc(a.recipient||"")}, ${esc(a.line1||"")}, ${esc(a.city||"")} ${esc(a.postal_code||a.pin||"")}, ${esc(a.state||"")}</p><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>${rows}</table><p>Subtotal: ${fmtINR(o.subtotal||0)} · Shipping: ${fmtINR(o.shipping||0)} · Discount: ${fmtINR(o.discount||0)}</p><p><b>Total: ${fmtINR(o.total||0)}</b> · ${esc(o.payment_method||"")} · Status: ${esc(o.status||"")}</p><script>window.print()<\/script></body></html>`);w.document.close();}catch(e){toast(e.message);}
}
function timelineHTML(order,items,shipments){
  const st=order.status||""; const fs=(items||[]).map(i=>i.fulfillment_status||"").join(" ");
  const ship=(shipments||[])[0];
  const steps=[["Order placed",true],["Confirmed / packed",["paid","cod_placed","confirmed","processing","shipped","out_for_delivery","delivered"].includes(st)],["Shipped",["shipped","out_for_delivery","delivered"].includes(st)||/shipped|out_for_delivery/.test(fs)],["Out for delivery",["out_for_delivery","delivered"].includes(st)||/out_for_delivery/.test(fs)],["Delivered",st==="delivered"||/delivered/.test(fs)]];
  let cur=-1; steps.forEach((s,i)=>{if(s[1])cur=i;});
  let h=`<div class="timeline">`+steps.map((s,i)=>`<div class="tlitem ${s[1]?"done":""} ${i===cur&&s[1]&&st!=="delivered"?"now":""}"><b>${s[0]}</b></div>`).join("")+`</div>`;
  if(ship) h+=`<div class="panel" style="padding:12px"><div class="kv"><span>Carrier</span><b>${esc(ship.carrier||"—")}</b></div><div class="kv"><span>Tracking</span><b>${esc(ship.tracking_number||"—")}</b></div><div class="kv"><span>Shipment status</span><b>${esc(ship.status||"")}</b></div>${ship.tracking_url?`<a href="${esc(ship.tracking_url)}" target="_blank" rel="noopener">Track with carrier →</a>`:""}</div>`;
  return h;
}
async function vOrderDetail(id){
  if(!state.user) return vAuth();
  let d; try{d=await api("/api/orders/track?order_id="+encodeURIComponent(id));}catch(e){$("#app").innerHTML=`<div class="err">${esc(e.message)}</div><button class="btn ghost" style="margin-top:10px" onclick="go('orders')">← My orders</button>`;return;}
  const o=d.order||{}; const a=o.address_snapshot||{};
  const canCancel=["cod_placed","paid","awaiting_payment"].includes(o.status);
  $("#app").innerHTML=`<button class="btn ghost" onclick="go('orders')">← My orders</button>
  <h1>Order ${esc(o.order_number||"")}</h1>
  <div class="detail" style="grid-template-columns:1.4fr 1fr;align-items:start"><div>
  <div class="panel"><div class="row space"><b>${esc(o.payment_method==="cod"?"Cash on Delivery":"Online payment")}</b><span>${statusBadge(o.status)}</span></div>
  <p class="sellerline">Placed ${fmtDate(o.created_at)} · Estimated delivery ${fmtDate(new Date(Date.now()+5*24*3600*1000))}</p>
  ${(d.items||[]).map(i=>`<div style="display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--line);align-items:center;flex-wrap:wrap"><img src="${esc(i.image||PH)}" style="width:60px;height:60px;object-fit:cover;border-radius:10px;cursor:pointer" onclick="go('product','${i.product_id}')" alt=""><div style="flex:1;min-width:150px"><b>${esc(i.title_snapshot||i.title||"Item")}</b><br><span class="sellerline">Sold by ${esc(i.seller_name||"BRO SHOP")}</span><br><span class="badge blue">${esc((i.fulfillment_status||i.status||"placed").replace(/_/g," "))}</span> ${i.tracking_number?`<span class="sellerline">Tracking: ${esc(i.tracking_number)}</span>`:""}</div><div><b>${fmtINR((i.price_snapshot||0)*(i.qty||1))}</b><br><span class="sellerline">${fmtINR(i.price_snapshot||0)} × ${i.qty||1}</span></div></div>`).join("")}
  <div class="kv"><span>Subtotal</span><b>${fmtINR(o.subtotal||0)}</b></div>${o.discount?`<div class="kv"><span>Discount</span><b>−${fmtINR(o.discount)}</b></div>`:""}<div class="kv"><span>Shipping</span><b>${o.shipping?fmtINR(o.shipping):"Free"}</b></div><div class="kv" style="border:0"><span><b>Total</b></span><b>${fmtINR(o.total||0)}</b></div>
  <div class="row" style="margin-top:10px">
  ${canCancel?`<button class="btn danger sm" onclick="orderAction('${o.id}','cancel')">Cancel order</button>`:""}
  <button class="btn ghost sm" onclick="printCustomerInvoice('${o.id}')">🧾 Invoice</button>
  <button class="btn ghost sm" onclick="go('chat','${o.id}')">💬 Message seller</button>
  <button class="btn ghost sm" onclick="buyAgain('${o.id}')">Buy again</button></div></div>
  <div class="panel"><h3>Request a return</h3><p class="sellerline">Pick an item and reason — the seller reviews it and refund follows their approval.</p>
  <label>Item</label><select id="ret_item" style="width:100%">${(d.items||[]).map(i=>`<option value="${i.id}">${esc(i.title_snapshot||i.title||"Item")} × ${i.qty||1}</option>`).join("")}</select>
  <label>Reason</label><select id="ret_reason" style="width:100%"><option>Wrong size / fit issue</option><option>Damaged or defective</option><option>Wrong item received</option><option>Changed my mind</option><option>Quality not as expected</option><option>Other</option></select>
  <label>Details (optional)</label><textarea id="ret_desc" rows="3" style="width:100%"></textarea>
  <button class="btn orange" style="margin-top:10px" onclick="submitReturn('${o.id}')">Submit return request</button></div>
  </div><div>
  <div class="panel"><h3>Tracking</h3>${timelineHTML(o,d.items,d.shipments)}</div>
  ${a&&a.recipient?`<div class="panel"><h3>Delivery address</h3><p><b>${esc(a.recipient)}</b><br>${esc(a.line1||"")}${a.line2?"<br>"+esc(a.line2):""}<br>${esc(a.city||"")}, ${esc(a.state||"")} — ${esc(a.postal_code||a.pin||"")}<br>${esc(a.phone||"")}</p></div>`:""}
  </div></div>`;
}
async function buyAgain(orderId){try{const d=await api("/api/orders/track?order_id="+encodeURIComponent(orderId));for(const i of (d.items||[])){await api("/api/cart/add",{method:"POST",body:{product_id:i.product_id,qty:i.qty||1,guest_id:state.guest_id}}).catch(()=>{});}await refreshCartCount();toast("Items added back to bag.");go("cart");}catch(e){toast(e.message);}}
async function submitReturn(orderId){const item=$("#ret_item")?.value;const reason=$("#ret_reason")?.value||"Customer return request";if(!item){toast("Select an item.");return;}try{await api("/api/my/returns",{method:"POST",body:{order_id:orderId,order_item_id:item,reason,description:$("#ret_desc")?.value||""}});toast("Return requested — seller will review it.");go("returns");}catch(e){toast(e.message);}}
async function vReturnsList(){
  if(!state.user) return vAuth();
  const rows=await api("/api/my/returns").catch(()=>[]);
  $("#app").innerHTML=`<h1>My returns</h1>${rows&&rows.length?rows.map(r=>`<div class="panel"><div class="row space"><b>${esc(r.order_number||"Order")}</b><span>${statusBadge(r.status)}</span></div><p><b>Reason:</b> ${esc(r.reason||"")}</p>${r.seller_note?`<p><b>Details:</b> ${esc(r.seller_note)}</p>`:""}<div class="kv"><span>Refund amount</span><b>${fmtINR(r.refund_amount||0)}</b></div><p class="sellerline">Requested ${fmtDate(r.created_at)}</p><button class="btn ghost sm" onclick="go('order-detail','${r.order_id}')">View order</button></div>`).join(""):emptyState("↩️","No returns yet","Return requests you submit from an order will appear here.","View orders","go('orders')")}`;
}
async function vChat(orderId){
  if(!state.user) return vAuth();
  let d=null; try{d=await api("/api/orders/track?order_id="+encodeURIComponent(orderId));}catch(e){}
  const msgs=await api("/api/my/messages?order_id="+encodeURIComponent(orderId)).catch(()=>[]);
  const sellerName=(d&&d.items&&d.items[0]&&d.items[0].seller_name)||"Seller";
  $("#app").innerHTML=`<button class="btn ghost" onclick="go('order-detail','${orderId}')">← Order</button>
  <h1>Message seller</h1><p class="sellerline">Order ${esc(d&&d.order?d.order.order_number:"")} · Seller: <b>${esc(sellerName)}</b> — replies appear here and in the seller panel.</p>
  <div class="panel" id="chatBox">${msgs&&msgs.length?msgs.map(m=>`<div style="text-align:${m.sender_role==="customer"?"right":"left"};margin:8px 0"><span class="badge ${m.sender_role==="customer"?"blue":""}" style="white-space:normal;text-align:left;display:inline-block;max-width:85%;padding:10px 12px">${esc(m.body)}</span><br><small style="color:var(--muted)">${esc(m.sender_role)} · ${fmtDate(m.created_at)}</small></div>`).join(""):emptyState("💬","No messages yet","Ask about your order — delivery, size, product questions.","",null)}</div>
  <div class="row"><input id="chat_in" placeholder="Type a message…" style="flex:1" onkeydown="if(event.key==='Enter')sendChat('${orderId}')"><button class="btn orange" onclick="sendChat('${orderId}')">Send</button></div>`;
}
async function sendChat(orderId){const v=$("#chat_in")?.value.trim();if(!v)return;try{await api("/api/my/messages",{method:"POST",body:{order_id:orderId,body:v}});vChat(orderId);}catch(e){toast(e.message);}}
