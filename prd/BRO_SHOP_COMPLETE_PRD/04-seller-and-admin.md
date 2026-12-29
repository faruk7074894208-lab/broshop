# 4. Seller Marketplace & Admin Operations

## Seller onboarding
1. Visitor opens `/sell`, reviews seller information and submits application.
2. Collect minimum necessary data: applicant name, email/phone, proposed store name, business type, address, tax/business identifiers only if legally/operationally required, and consent.
3. Application status: `draft`, `submitted`, `under_review`, `approved`, `rejected`, `suspended`.
4. Admin reviews, records decision/reason and audit event.
5. Approved seller gets seller dashboard access; rejected/suspended seller cannot publish or fulfil new orders.
6. Sensitive business documents must be private, access-controlled and retention-limited.

## Seller dashboard
- Overview: sales, order counts, pending fulfilment, low-stock products; figures scoped to seller.
- Store profile: name, slug, logo, banner, description, contact/support details.
- Products: create/edit/archive, images, category, attributes, SKU, variants, price, compare-at price, stock, shipping/return settings, draft/published state.
- Inventory: stock adjustments with reason and audit trail; prevent negative stock.
- Orders: show only seller's order items; accept/process where required, pack, dispatch, tracking carrier/number, mark delivered only through trusted status flow.
- Reports: seller-scoped sales and fees; do not expose other sellers' data.
- Payouts: show only reconciled/approved payout records. Do not imply automatic payouts until a payout provider/process exists.

## Seller and platform-owned inventory
Support two ownership modes:
- `platform`: products managed by platform admin.
- `seller`: products owned by an approved seller.
Orders can contain products from multiple sellers. Split an order into seller-specific fulfilment groups/order items while retaining one customer-facing order and consistent payment reconciliation.

## Commission and revenue
- Configurable commission rule by seller/category or global default.
- Snapshot commission rate and calculated fee on each order item at purchase time.
- Store gross amount, discounts allocation, tax, shipping, platform fee, seller net and refund adjustments explicitly.
- Do not recalculate historical order fees when commission settings change.
- Payout workflow can be manual initially: `pending`, `approved`, `processing`, `paid`, `failed`, `held`; every transition audited.

## Admin dashboard
- Overview and operational KPIs.
- Users: search, inspect, suspend/reactivate with reason; never display passwords or secrets.
- Seller applications: review, approve, reject, suspend.
- Catalogue: products, categories, attributes, inventory, featured sections and moderation.
- Orders: search, inspect, status updates with valid transition rules, cancellation and return decisions.
- Payments/refunds: reconcile provider events, initiate supported refunds, view failures.
- Promotions: coupon codes, validity windows, usage caps, minimum spend, product/category/seller scope.
- Content: homepage sections, banners, static policy pages.
- Settings: shipping rules, tax configuration, commission defaults, COD rules, contact details.
- Audit log: actor, action, resource, before/after metadata where safe, timestamp, request ID.

## Admin security
Admin pages must be server protected. Require MFA for admins where supported. Use least privilege, explicit confirmation for destructive actions, soft-delete where appropriate, and immutable audit events for financial/status changes.
