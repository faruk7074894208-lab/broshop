# BRO SHOP — Complete Product Requirements Document

This ZIP contains a 10-part implementation PRD for the BRO SHOP India marketplace.

## Contents
1. Product vision, scope and confirmed decisions
2. Users, roles, authentication and authorization
3. Customer experience and pages
4. Seller marketplace and admin operations
5. Orders, payments, shipping, returns and refunds
6. Data model, Supabase PostgreSQL and image storage
7. Design system and UI
8. Environment variables, integrations and deployment
9. API workflows and business rules
10. QA, acceptance criteria, roadmap and coding-agent instructions

Also included:
- `.env.example` — variable names only; all values intentionally blank.
- `BRO_SHOP_COMPLETE_PRD.md` — combined copy of all ten sections.

## Important architecture clarification
Supabase PostgreSQL is the selected database and Supabase Auth is the default authentication provider. Firebase is optional and should only be configured if a specific Firebase service is intentionally required. Do not create duplicate auth/database systems. Never commit secrets.

## Confirmed project decisions carried into this PRD
- India / INR (₹)
- All general product categories
- Online payments + Cash on Delivery
- Platform-owned products + third-party sellers
- Supabase PostgreSQL
- Vercel hosting
- GitHub repository for individual image files, with image URLs/metadata stored in the database

## Reference website
https://op-shop-marketplace-pyoi-b6zzilx05-ebowepa734-5813.vercel.app/

The live reference currently shows the BRO SHOP discovery-led homepage, category exploration, product search area, seller CTA, India/INR footer and a “Checkout coming soon” cart state. The PRD treats checkout, auth, seller/admin operations and backend behavior as requirements to implement and verify—not as already completed features.

## Use with a coding agent
Give the agent the combined PRD or the entire ZIP. Ask it to audit the repository first, map current implementation against the requirements, then implement phase by phase with tests. The agent must not claim production readiness until P0 acceptance criteria pass.

## Before production
Choose and configure an Indian payment gateway, email provider, shipping workflow/provider, tax/GST policy, return policy and seller payout process. These cannot be safely guessed from the website URL.
