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
