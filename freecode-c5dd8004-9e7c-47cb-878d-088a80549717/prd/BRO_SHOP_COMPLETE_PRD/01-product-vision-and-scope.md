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
