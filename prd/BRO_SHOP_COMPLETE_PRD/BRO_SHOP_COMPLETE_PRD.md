# BRO SHOP — Complete PRD

# 1. Product Vision, Goals, Scope & Decisions

## Product
**BRO SHOP** is a multi-vendor e-commerce marketplace for India. The live reference is https://op-shop-marketplace-pyoi-b6zzilx05-ebowepa734-5813.vercel.app/ and currently presents the brand as “Discover More. Shop Better.” with a clean discovery-led homepage, category exploration, product search, seller acquisition CTA, INR pricing and a shopping bag.

## Product vision
Build a trustworthy, responsive marketplace where customers can discover and buy products across broad categories, sellers can list and fulfil products, and administrators can manage the marketplace end-to-end.

## Confirmed project decisions
- Brand: BRO SHOP / BRO.SHOP.
- Market and default locale: India; currency INR (₹).
- Catalogue: all general product categories (not limited to one vertical).
- Payments: **both online payment and Cash on Delivery (COD)**.
- Seller model: **both platform-owned inventory and third-party sellers**.
- Database: Supabase PostgreSQL.
- Hosting/deployment: Vercel; a build has previously been reported successful. The coding agent must still verify the current repository and deployment.
- Product image workflow: each image is a separate file in a GitHub repository; the database stores its URL and metadata.
- Environment configuration: all credentials and environment-specific settings must be configured through environment variables. Never hard-code secrets.
- Reference UI: the live BRO SHOP URL above. Treat it as a visual/product reference, not proof that checkout, auth, admin, or APIs are already implemented.

## Goals
1. Customers can register, sign in, browse, search, filter, add to cart, checkout, pay, track orders and request cancellation/returns according to policy.
2. Sellers can apply, be approved, manage their store/catalogue, inventory, prices and orders.
3. Admins can manage users, sellers, products, categories, orders, payments, refunds, commissions, promotions and site content.
4. Secure server-side authorization and auditable business operations.
5. Mobile-first, accessible, fast UI with a coherent BRO SHOP design system.
6. Reliable deployment, observability, backups and operational documentation.

## Out of scope for initial release
- Native iOS/Android apps.
- International shipping or currencies.
- Automated cross-border tax handling.
- Live chat/video, auctions, subscriptions, loyalty points and complex warehouse integrations unless explicitly added later.
- Firebase as a second database/auth provider by default. Supabase is the canonical backend unless the owner explicitly decides to use a specific Firebase product.

## Success metrics
Track conversion rate, add-to-cart rate, checkout completion, payment success/failure, order cancellation, seller approval time, seller fulfilment time, refund rate, search-to-product click rate, page performance and error rate. Establish baselines after launch; do not invent targets before analytics data exists.

## Acceptance
The product is not “complete” merely because the homepage builds. All P0 customer, seller, admin, payment, database, security and deployment acceptance criteria in this PRD must pass in a staging environment.


---

# 2. Users, Roles, Authentication & Authorization

## Roles
- **Guest:** browse public catalogue, search, view product/store pages, manage a temporary cart; checkout may require account creation or verified contact details.
- **Customer:** guest capabilities plus profile, saved addresses, persistent cart, checkout, orders, payment history, reviews and support requests.
- **Seller applicant:** submit seller application and required business/contact information; cannot publish products until approved.
- **Seller:** manage own store, products, inventory, fulfilment, order items, shipping updates and permitted reports.
- **Admin:** manage marketplace-wide resources and operations.
- **Super Admin:** manage admins, global settings, payment/provider configuration metadata and sensitive operational controls.
- **Support/Operations (optional):** least-privilege access to customer/order support without access to secrets or unrelated seller financial data.

## Authentication
Use **Supabase Auth as the single source of truth** for identity and sessions unless the repository already has a deliberately chosen, functioning auth system. Support:
- Email/password sign-up and sign-in.
- Email verification.
- Password reset via secure, expiring link.
- Sign out and session refresh.
- Optional Google OAuth only when configured and enabled.
- Optional phone OTP only after provider, cost and abuse controls are configured.
- Account deletion/deactivation request and privacy workflow.

Do not store passwords in application tables. Do not implement custom password hashing when Supabase Auth is available.

## Registration flow
1. User enters name, email, password and accepts Terms/Privacy.
2. Validate input on client and server; normalize email.
3. Create Supabase Auth user; send verification email.
4. Create/update profile row through a trusted server-side flow or database trigger.
5. Until verified, restrict high-risk actions (checkout, seller application, review posting) according to product policy.
6. On successful verification, route to intended destination or account dashboard.

## Login flow
1. Validate credentials server-side through Supabase Auth.
2. Establish secure session using the framework's supported SSR/client pattern.
3. Redirect by role and requested destination.
4. Apply rate limits, generic auth errors and abuse protection.
5. Never reveal whether an email exists in password-reset responses.

## Authorization rules
- Enforce authorization on the server and database, not only by hiding UI.
- Enable Row Level Security (RLS) on every user-owned or tenant-owned table.
- Customer can read/update only their own profile, addresses, cart, orders, reviews and support cases.
- Seller can access only their seller account, store, products, inventory and seller-owned order items.
- Seller cannot change their own approval status, commission rate, payout status or another seller's data.
- Admin access must be checked using trusted claims/role tables and server-side policies. Never trust a role sent from the browser.
- Super Admin actions require elevated authorization and audit logging.
- Public catalogue reads may be allowed for active/published products only.

## Profile
Fields: auth user ID, display name, email (from Auth), phone, avatar URL, preferred locale, created/updated timestamps. Avoid collecting unnecessary personal data. Address data belongs in a separate table.

## Account safety
Implement login throttling, verification, secure reset, session invalidation on sensitive changes, optional MFA for admins, audit logs, and generic error messages. Do not put service-role keys in browser bundles.


---

# 3. Customer Experience, Navigation & Page Requirements

## Global layout
- Responsive header: BRO SHOP logo, Shop, Categories, Sell on BRO SHOP, search, account, wishlist (if enabled), cart/bag count.
- Sticky or compact header on mobile; accessible menu and focus management.
- Footer: About, Contact, Help/FAQ, Shipping, Returns/Refunds, Terms, Privacy, seller information and social links (only real links).
- Show locale/currency as India · INR ₹.
- Use consistent loading, empty, error, success and disabled states.

## Required routes/pages
1. `/` Home: hero, primary CTA, category tiles, curated product sections, seller CTA, trust/support strip.
2. `/shop` or `/products`: searchable, filterable product listing.
3. `/categories/[slug]`: category and subcategory listing.
4. `/products/[slug]`: product details, gallery, price, stock, variants, seller, delivery estimate, policy summary, quantity, add-to-cart and buy-now.
5. `/search`: query results, sorting, filters and no-results suggestions.
6. `/cart`: items, quantity changes, remove/save-for-later, subtotal and checkout CTA.
7. `/checkout`: contact, address, delivery, payment selection, order review and confirmation.
8. `/orders/[id]`: customer order details, status timeline, shipment and support/cancel/return actions when eligible.
9. `/account`: profile, addresses, orders, wishlist, security and support.
10. `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`.
11. `/stores/[slug]`: seller storefront, profile, ratings and seller products.
12. `/sell`: seller benefits and application CTA; `/seller/*` dashboard routes.
13. `/help`, `/contact`, `/shipping-policy`, `/return-policy`, `/privacy`, `/terms`.

## Home page design
Use the current live reference as the starting direction:
- Brand line: “Discover More. Shop Better.”
- Editorial hero with short value proposition and “Explore collection”.
- Category discovery (examples in the current reference include tech, style and home; catalogue remains broad).
- “The BRO SHOP Edit” product shelf.
- Search products or stores.
- “Have something great to sell?” seller CTA.
- Trust/support footer.
The current site displays “Checkout coming soon”; replace this with a fully working cart/checkout only after backend and payment integration pass acceptance tests.

## Product listing
- Product cards show image, title, current price, optional compare-at price, rating only when real review data exists, stock/offer labels only when true, seller/store identity and quick add where variants permit.
- Filters: category, price range, seller, availability, rating (only with data), attributes relevant to category.
- Sorting: relevance, newest, price low-high, price high-low, popularity (only when measured).
- URL query parameters should preserve shareable search/filter state.
- Paginate or use cursor-based loading; avoid loading the full catalogue at once.

## Product detail
- Image gallery with alt text and responsive image sizing.
- Title, SKU where useful, price in INR, discount math, variant selectors, stock state, quantity selector, seller details, delivery PIN/postcode estimate (if shipping service supports it), description, specifications, return policy and related items.
- Validate variant and stock before adding to cart and again during checkout.
- Never fabricate reviews, ratings, delivery promises, badges or inventory.

## Cart and checkout
- Persist cart for signed-in users; support guest cart with safe merge on sign-in.
- Recalculate price, tax, shipping, discounts and stock on the server at checkout. Client totals are display-only.
- Show line items, seller grouping, shipping, discounts, tax breakdown and grand total.
- COD availability may depend on address, seller, category, order value and shipping rules.
- Prevent duplicate orders on refresh/retry with idempotency keys.
- Confirmation page shows order number and next steps; do not mark an online payment paid based only on the browser redirect.

## Accessibility and responsive behavior
Target WCAG 2.2 AA where practical: semantic landmarks, keyboard navigation, visible focus, contrast, labels, alt text, reduced motion, accessible validation and screen-reader announcements. Test at narrow mobile, tablet and desktop widths.


---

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


---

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


---

# 6. Data Model, Supabase PostgreSQL & Storage

## Backend architecture
- Supabase PostgreSQL is the canonical relational database.
- Supabase Auth is the default identity/session provider.
- Use server-side API routes/server actions for privileged operations.
- Use migrations checked into version control; never rely on undocumented dashboard-only schema edits.
- Enable RLS for all exposed tables and test policies with customer, seller, admin and anonymous roles.
- Use database transactions/functions for inventory reservation, order creation, payment reconciliation and other multi-row invariants.

## Core tables (minimum)
- `profiles`: `id` (Auth UUID PK), display name, phone, avatar URL, locale, timestamps.
- `user_roles`: user ID, role, created by, timestamps; role mutation restricted to trusted admin process.
- `addresses`: owner user ID, recipient, phone, address lines, city, state, postal code, country, default flag.
- `seller_applications`: applicant, store details, status, review metadata.
- `sellers`: owner user ID, store name/slug, description, logo/banner URLs, status, commission configuration reference.
- `categories`: parent ID, name, slug, description, active/sort order.
- `products`: owner type (`platform`/`seller`), seller ID nullable, title, slug, description, category, status, SKU, currency, timestamps.
- `product_images`: product ID, URL, storage provider, repository/path, alt text, sort order, dimensions, created by.
- `product_variants`: product ID, SKU, attributes JSONB, price, compare-at price, active.
- `inventory`: variant/product ID, available, reserved, updated timestamp; changes audited.
- `carts`, `cart_items`: user or guest cart identifier, product/variant, quantity.
- `wishlists`, `wishlist_items` (optional).
- `orders`: customer ID, order number, status, currency, totals, address snapshot, timestamps.
- `order_items`: order ID, seller ID nullable, product/variant IDs, immutable product/price/tax/fee snapshots, quantity and status.
- `seller_fulfillments`: order ID, seller ID, status, carrier/tracking and timestamps.
- `payments`: order ID, provider, provider order/payment IDs, amount, currency, status, idempotency key.
- `payment_events`: provider event ID unique, signature verification result, payload metadata safely redacted, processed timestamp.
- `refunds`: payment/order/item references, amount, status, reason, provider/manual reference.
- `coupons`, `coupon_redemptions`.
- `reviews`: customer, product, order item, rating, text, moderation status; verified purchase enforced.
- `support_tickets`, `support_messages` (optional).
- `audit_logs`: actor, action, entity type/id, safe metadata, request ID, timestamp.
- `site_settings` / `homepage_sections`: admin-managed configuration, no secrets.

## Data integrity
- Use UUID primary keys and foreign keys.
- Use `numeric(12,2)` or a suitable exact decimal type for money; never floating point for currency.
- Store currency as ISO code (`INR`) and persist purchase-time price snapshots.
- Use UTC timestamps in database; format to user's locale in UI.
- Unique constraints for product/store slugs, SKUs within appropriate scope, order number, payment event ID and idempotency keys.
- Add indexes for status, seller/customer IDs, product category, slug, created timestamps and common search/filter fields.
- Soft-delete or archive where business history must be retained.
- Use database constraints to prevent negative quantity/price and invalid state combinations.

## RLS policy requirements
- Anonymous users can select only active/published public catalogue and public seller profiles.
- Customers can select their own profile, addresses, carts and orders.
- Sellers can select/update only resources linked to their approved seller ID; published catalogue may be public.
- Customers cannot write payment/order totals directly.
- Browser clients cannot grant roles, approve sellers, update payment states or alter audit logs.
- Service-role access is server-only and tightly scoped.
- Admin policies use trusted role checks, not user-editable profile fields.

## Images in GitHub
Project decision: each image is an individual file in a designated GitHub repository; store the resulting image URL plus repository/path metadata in `product_images`.
- Upload through a server-side endpoint using a GitHub fine-grained token limited to the intended repository and contents permission.
- Never expose the GitHub token in client code or `NEXT_PUBLIC_*`.
- Validate MIME type, file signature, file size, dimensions and image count; re-encode images to remove unsafe metadata where practical.
- Generate collision-resistant filenames and avoid overwriting unrelated assets.
- Save DB metadata only after upload succeeds; clean up orphaned files if DB write fails.
- Deleting/replacing images must be authorized and auditable.
- Use stable raw/CDN URLs and test caching/CORS. GitHub is not an ideal high-volume image CDN; document rate-limit and bandwidth risks and keep an adapter so images can migrate to Supabase Storage or an object-storage CDN later.

## Firebase clarification
The owner mentioned a Firebase API key. A Firebase web API key is not a secret in the same way as a service-account private key, but it still belongs in environment configuration and must have appropriate API restrictions. **Do not add Firebase merely to hold an API key.** With Supabase already selected for database and default auth, Firebase should be optional and used only if the owner explicitly needs a Firebase product (for example Analytics or FCM). Avoid maintaining two competing auth/database systems. Any Firebase Admin service-account credential must remain server-only and never be committed.


---

# 7. Visual Design System & Interaction Standards

## Design direction
Keep the current BRO SHOP identity: clean, modern, editorial marketplace, discovery-first, confident but friendly. The live homepage currently uses a light, minimal composition, dark typography, restrained accents, category discovery and a seller invitation. Preserve recognizable brand cues while improving usability and completing missing flows.

## Tokens (initial proposal; tune to existing source assets)
- Background: warm/off-white or neutral white.
- Primary text: near-black/charcoal.
- Secondary text: muted gray with sufficient contrast.
- Accent: one distinctive brand accent used for primary CTA, links and active states; derive from existing logo/assets if available rather than inventing a new brand color.
- Surfaces: white cards, subtle neutral borders, restrained shadows.
- Radius: consistent medium rounded corners; avoid excessive pill shapes.
- Typography: readable sans-serif with clear hierarchy; use locally bundled/licensed fonts where possible.
- Spacing: consistent 4/8px rhythm.
- Motion: subtle, short transitions; respect `prefers-reduced-motion`.

## Components
Create reusable components:
- Header, mobile navigation, footer, breadcrumb.
- Search input with suggestions and clear state.
- Category tile, product card, product grid, product gallery.
- Price display, stock badge, rating display (only real data), quantity control.
- Filter drawer/sidebar, sort selector, pagination/load-more.
- Cart line item, order summary, address form, payment method selector.
- Form field, validation message, toast/alert, modal/dialog, skeleton loader, empty state.
- Seller badge/store card and status timeline.
- Admin data table, filters, pagination, confirmation dialog.

## Interaction rules
- Buttons must have clear labels and disabled/loading states.
- Destructive actions require confirmation.
- Forms show inline errors and preserve valid input.
- Add-to-cart gives confirmation and updates header count.
- Checkout prevents double submit and clearly explains payment state.
- Use skeletons for loading and useful empty states for no products/orders.
- Never rely on color alone to communicate state.
- Avoid fake scarcity, fake countdowns, fabricated reviews or deceptive discount pricing.

## Responsive behavior
- Mobile-first; product grid adapts to available width.
- Mobile filter drawer with apply/reset controls.
- Checkout forms stack vertically on mobile; summary remains easy to review.
- Seller/admin tables become readable cards or horizontally scrollable with accessible labels.
- Images use responsive sizes, consistent aspect ratios and lazy loading below the fold.

## Visual QA
Compare implementation with the live reference at desktop and mobile sizes. Verify layout consistency across home, listing, detail, cart, checkout, account, seller and admin screens. Do not treat screenshot similarity as more important than functional accessibility and correct business behavior.


---

# 8. Environment Variables, Integrations & Deployment

## Critical rule
All configuration belongs in environment variables or the hosting provider's secret manager. Commit only `.env.example` with blank placeholders. Never commit `.env`, credentials, access tokens, private keys, service-role keys or production secrets.

## Suggested `.env.example`
```dotenv
# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SITE_NAME=BRO SHOP
NODE_ENV=development

# Supabase (public URL and anon/publishable key may be exposed to browser;
# service role is server-only)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# GitHub image repository (server-only)
GITHUB_TOKEN=
GITHUB_OWNER=
GITHUB_REPOSITORY=
GITHUB_BRANCH=main
GITHUB_ASSET_BASE_URL=

# Payment gateway (choose provider before production)
PAYMENT_PROVIDER=
PAYMENT_PUBLIC_KEY=
PAYMENT_SECRET_KEY=
PAYMENT_WEBHOOK_SECRET=

# Shipping (optional; use only after selecting provider)
SHIPPING_PROVIDER=
SHIPPING_API_KEY=
SHIPPING_WEBHOOK_SECRET=

# Email provider (optional)
EMAIL_PROVIDER=
EMAIL_API_KEY=
EMAIL_FROM=

# OAuth (optional; configure only if enabled)
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=

# Firebase (OPTIONAL — only if a Firebase product is explicitly used)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
# Firebase Admin credentials: prefer workload identity/secret manager;
# if JSON is unavoidable, store server-side only and never commit it.
FIREBASE_SERVICE_ACCOUNT_JSON=

# Observability (optional)
SENTRY_DSN=
NEXT_PUBLIC_ANALYTICS_ID=
```

Adapt names to the actual framework and installed SDK. Do not add unused variables just because they appear above. Firebase variables are optional and do not replace Supabase configuration.

## Key exposure classification
- Browser-exposed: only values intentionally prefixed for public use, such as Supabase URL/anon key and Firebase web config if Firebase is enabled. Public keys still need provider restrictions and database RLS.
- Server-only: Supabase service-role key, GitHub token, payment secret/webhook secret, shipping/email secrets, OAuth client secret, Firebase service-account credential.
- Never prefix server-only secrets with `NEXT_PUBLIC_` (or the framework's equivalent).

## Local setup
1. Inspect repository and identify actual framework/package manager; do not migrate framework without need.
2. Install dependencies using the lockfile's package manager.
3. Copy `.env.example` to local `.env.local` (or framework equivalent).
4. Create Supabase project and apply versioned migrations.
5. Configure Auth redirect URLs and email templates.
6. Create restricted GitHub token and image repository.
7. Configure sandbox payment credentials and webhook endpoint.
8. Run lint, typecheck, unit/integration tests and production build.
9. Test all roles and flows against staging.

## Vercel deployment
- Connect the correct GitHub repository and production branch.
- Add variables separately for Development, Preview and Production.
- Ensure Supabase Auth redirect URLs include exact deployed domains.
- Configure payment webhook URL for each environment that needs it.
- Deploy preview first; run smoke and end-to-end tests; then promote production.
- Rebuild after changing environment variables.
- Verify deployment logs, runtime errors, domain, SSL and rollback procedure.

## Security and operations
- Rotate secrets if they were ever committed or pasted into chat/logs.
- Use least-privilege tokens and separate staging/production credentials.
- Add rate limiting to auth, search, checkout, upload and seller application endpoints.
- Validate inputs server-side; protect against CSRF where relevant, XSS, SQL injection, SSRF and malicious uploads.
- Use secure cookies, HTTPS, appropriate security headers and content security policy.
- Back up database and test restore. Define retention and deletion policies.
- Add error monitoring, structured logs and alerts without logging secrets or full payment/personal payloads.


---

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


---

# 10. QA, Acceptance Criteria, Release Plan & Coding-Agent Instructions

## P0 release acceptance
### Customer
- [ ] Guest can browse active products and categories.
- [ ] Search, filters, sort and pagination work and preserve URL state.
- [ ] Product detail displays accurate price, variant and stock.
- [ ] Signup, email verification, login, logout and password reset work.
- [ ] Customer can manage profile and addresses.
- [ ] Cart persists and merges safely after login.
- [ ] Checkout revalidates price, stock, address, shipping, tax and discounts on server.
- [ ] Online payment is verified by signed webhook; browser redirect alone cannot mark paid.
- [ ] COD eligibility is server-enforced and COD order status is clear.
- [ ] Customer can view order history and permitted order actions.
### Seller
- [ ] Seller application can be submitted and reviewed.
- [ ] Unapproved seller cannot publish products or access seller operations.
- [ ] Approved seller can manage own products, images, stock and seller order items only.
- [ ] Multi-seller order creates correct seller fulfilment groups and fee snapshots.
### Admin
- [ ] Admin routes and APIs reject non-admin users.
- [ ] Admin can moderate products/sellers, manage orders and content.
- [ ] Financial/status changes are auditable.
### Backend/security
- [ ] Migrations run from a clean database.
- [ ] RLS tests prove cross-user and cross-seller access is denied.
- [ ] No secrets appear in client bundle, Git history, logs or error responses.
- [ ] Upload validation and authorization work.
- [ ] Webhooks are signature-verified and idempotent.
- [ ] Inventory cannot become negative or oversell under concurrent checkout.
### Quality/deployment
- [ ] Responsive layouts work on mobile/tablet/desktop.
- [ ] Keyboard and screen-reader basics pass.
- [ ] Lint, typecheck, unit, integration and end-to-end tests pass.
- [ ] Production build succeeds.
- [ ] Vercel preview smoke test passes; rollback path is documented.

## Suggested test matrix
- Guest, customer A, customer B, seller A, seller B, admin and unauthenticated API caller.
- Product with no variants, product with variants, out-of-stock product, inactive product, platform-owned and seller-owned products.
- Online success, failure, timeout, duplicate webhook, invalid signature, amount mismatch.
- COD eligible/ineligible address, order cancellation, partial return/refund, multi-seller partial fulfilment.
- Image upload valid/oversized/unsupported/malicious file and GitHub API failure.
- Concurrent purchase of final stock unit.
- Mobile 360px, tablet, desktop and slow network.

## Phased delivery
- **Phase 0 — Repository audit:** inspect framework, current pages, dependencies, existing Supabase schema, environment variable usage and Vercel settings. Report what exists versus missing.
- **Phase 1 — Foundation:** design tokens, shared layout, routing, Supabase clients, migrations, RLS, auth and profile.
- **Phase 2 — Catalogue:** categories, products, search/filter, product detail, GitHub image upload.
- **Phase 3 — Cart and checkout:** server cart validation, addresses, shipping/tax configuration, order creation, inventory reservation.
- **Phase 4 — Payments:** sandbox online gateway, verified webhooks, COD rules, reconciliation.
- **Phase 5 — Seller:** application, approval, dashboard, products, inventory and fulfilment.
- **Phase 6 — Admin:** catalogue moderation, sellers, orders, refunds, content, settings and audit logs.
- **Phase 7 — Hardening:** security, accessibility, performance, SEO, monitoring, backup/restore and end-to-end QA.
- **Phase 8 — Release:** staging sign-off, production env, webhook setup, deployment smoke tests and rollback readiness.

## Coding-agent operating instructions
1. Start by inspecting the actual repository and current live reference. Do not assume a framework, database schema or feature is present merely because it is mentioned here.
2. Produce a short audit: implemented, partially implemented, missing, risky, and exact files to change.
3. Preserve existing working architecture where reasonable. Do not replace the framework or database without a documented reason and owner approval.
4. Implement in small, testable increments. After each phase run lint, typecheck, tests and build; fix regressions before continuing.
5. Use Supabase PostgreSQL and Supabase Auth as canonical backend/auth by default. Firebase is optional only when a Firebase service is explicitly selected.
6. Do not hard-code credentials. Read only from environment variables; update `.env.example` with names and descriptions, never values.
7. Add migrations and RLS policies to version control. Test policies with multiple identities and roles.
8. Never expose service-role, GitHub, payment, webhook or Firebase Admin secrets to browser code.
9. Never fake checkout success, payment status, inventory, ratings, tracking or seller payout.
10. If a provider credential or owner decision is missing, implement a safe adapter/configuration placeholder and document the exact required setup; do not invent credentials or claim the integration is live.
11. Before release, complete every applicable P0 acceptance checkbox and report test evidence, deployment URL and any remaining blockers.
12. Keep the UI aligned with the BRO SHOP reference and the requirements in this PRD; do not stop at a static mockup.


---

