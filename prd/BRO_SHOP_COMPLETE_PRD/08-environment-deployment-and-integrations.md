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
