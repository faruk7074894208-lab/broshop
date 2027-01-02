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
