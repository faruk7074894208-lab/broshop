# 5. Orders, Payments, Shipping, Returns & Refunds

## Payment methods
The marketplace supports both:
1. **Online payment:** integrate a payment gateway suitable for India (provider to be selected/configured by owner). Keep provider behind a server-side adapter so it can be replaced.
2. **Cash on Delivery:** show only when configured eligibility rules pass.

Do not assume a provider is already connected. Do not hard-code gateway credentials. Never store card numbers, CVV or raw payment credentials.

## Online payment lifecycle
1. Server creates a pending order/payment attempt using validated server-side cart data.
2. Server creates provider order/session and returns only safe checkout data to browser.
3. Customer completes provider checkout.
4. Provider webhook is signature-verified on server and deduplicated by provider event ID.
5. Server updates payment and order state transactionally.
6. Browser success/cancel route is informational; webhook/server verification is authoritative.
7. Failed/abandoned payment does not create a paid order. Allow safe retry with idempotency.

Suggested payment states: `created`, `pending`, `authorized`, `paid`, `failed`, `cancelled`, `partially_refunded`, `refunded`, `disputed`.

## COD lifecycle
- Customer selects COD only when server-side eligibility passes.
- Order starts as `placed_cod` or equivalent and remains unpaid until collected/confirmed.
- Record collection status and reconciliation separately from fulfilment status.
- Prevent COD abuse with configurable order limits, verification and address/customer risk controls.

## Order model
One customer order can contain multiple seller fulfilment groups. Preserve:
- Customer-facing order number.
- Immutable item snapshots (title, SKU, variant, unit price, quantity, tax, seller).
- Price/tax/shipping/discount/commission snapshots.
- Payment attempts and provider references.
- Fulfilment and tracking per seller group.
- Cancellation, return and refund history.

Suggested order states: `pending_payment`, `placed`, `confirmed`, `processing`, `partially_shipped`, `shipped`, `delivered`, `cancel_requested`, `cancelled`, `return_requested`, `returned`, `completed`, `on_hold`. Define allowed transitions in server code and test them.

## Shipping
- Start with configurable shipping zones/rates or a manually managed shipping workflow.
- Store shipping address snapshot on order.
- Support carrier, tracking number, tracking URL and dispatch/delivery timestamps.
- Delivery estimate must be based on configured rules/provider response; otherwise display a cautious range or “not available”.
- Shipping fees and COD fees must be calculated server-side.
- Support seller-specific dispatch if multi-seller order.

## Cancellation, returns and refunds
- Publish clear policy and eligibility windows before launch.
- Customer can request cancellation/return only while eligible.
- Admin/operations approves or rejects with reason.
- Refunds are initiated only through supported provider/manual reconciliation and recorded with amount, reason, actor and reference.
- Partial refunds must allocate correctly across line items, tax, shipping and seller settlement.
- COD refunds require a separately defined bank/UPI/manual process; do not claim automated refund if not implemented.

## Tax and legal configuration
India tax/GST treatment depends on seller, product, location and legal status. Keep tax rules configurable and obtain qualified accounting/legal review before production. Do not invent GST rates or claim legal compliance without review.
