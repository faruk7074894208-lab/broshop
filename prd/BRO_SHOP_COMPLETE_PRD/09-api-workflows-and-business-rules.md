# 9. API Contracts, Workflows & Business Rules

## API conventions
- Use the existing repository's conventions (REST route handlers, server actions or equivalent); do not introduce a second API style without reason.
- Validate every request with a shared schema library or equivalent.
- Return consistent errors: `code`, safe `message`, optional field errors, request ID.
- Use pagination (`limit`, cursor/page), filtering and sorting with allowlists.
- Never trust browser-provided prices, seller IDs, role claims, totals or payment status.
- Apply idempotency to order creation, payment initiation, webhook processing and refunds.

## Suggested endpoint capabilities
- Auth: Supabase Auth SDK flows; profile read/update.
- Catalogue: list products, product detail, categories, search, stores.
- Cart: get, add, update quantity, remove, merge guest cart.
- Checkout: quote/validate cart, address validation, shipping options, create order, create payment session.
- Payments: provider webhook, payment status read.
- Orders: customer list/detail, cancel request, return request.
- Sellers: application create/status, seller dashboard, product CRUD, inventory adjustment, seller order fulfilment.
- Admin: users, sellers, catalogue, orders, refunds, coupons, homepage content, settings, audit log.

## Critical workflows
### Product publish
Draft → validate required fields/images/category/price/stock → seller approval check → publish → public catalogue visibility. Admin moderation can unpublish/suspend.

### Inventory reservation and order placement
1. Fetch cart from trusted database.
2. Re-read current prices, active state, variants and stock.
3. Validate coupon, shipping, tax and COD eligibility.
4. In a transaction, reserve stock and create pending order/items with immutable snapshots.
5. Initiate payment or create COD order.
6. On payment success/confirmed COD placement, convert reservation to committed stock; on timeout/failure, release reservation.
7. Prevent overselling with row locks or atomic conditional updates.

### Webhook
1. Verify signature against raw request body.
2. Check unique provider event ID.
3. Persist event and process idempotently.
4. Validate provider amount/currency/order reference.
5. Update payment/order transactionally.
6. Return provider-expected acknowledgement; retry safely on transient failure.

### Multi-seller checkout
- Split line items by seller for fulfilment and seller reporting.
- Maintain one customer order with per-seller fulfilment records.
- Calculate seller fee/net per item and persist snapshots.
- If partial cancellation/refund occurs, adjust only affected items and seller settlement.

### Discounts
- Validate expiry, usage cap, minimum spend, scope and per-user limit on server.
- Allocate order-level discounts proportionally or by explicit policy.
- Store redemption and allocation records to prevent double use.

## Business rules
- Only active/published products are purchasable.
- Quantity must be a positive integer and not exceed stock or configured limits.
- Prices and currency are server-authoritative.
- No order is considered online-paid until a verified provider event or trusted reconciliation confirms it.
- No seller can fulfil another seller's items.
- Reviews require a delivered/eligible purchase; one review per eligible order item unless policy says otherwise.
- Customer can access only their own orders and personal data.
- All admin overrides and financial adjustments require reason and audit log.
- Do not display seller payouts as completed until payment/reconciliation evidence exists.
