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
