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
