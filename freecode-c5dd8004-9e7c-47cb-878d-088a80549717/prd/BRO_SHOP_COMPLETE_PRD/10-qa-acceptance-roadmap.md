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
