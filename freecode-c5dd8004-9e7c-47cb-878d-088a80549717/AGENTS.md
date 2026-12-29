# Project notes

freecode reads this file before every change. Add anything it should always remember about this project.

## BRO SHOP
- Brand: BRO SHOP / BRO.SHOP, India, INR (₹). Tagline: "Discover More. Shop Better."
- PRD: `BRO_SHOP_COMPLETE_PRD.zip` + extracted `prd/` (10 sections) — audit before claiming features.
- Preview app: Cloudflare Worker + D1 (`src/index.ts`, `public/`). Production target: Supabase Postgres (`supabase/migrations/0001_bro_shop_schema.sql` with RLS) on Vercel.
- WordPress.com site via MCP: broshopdotstore.wordpress.com (Coming Soon, limited tools — no plugin mgmt).
- All secrets ONLY via env vars (see `.env.example`). Payment secrets + GitHub token are server-only.
- Payments: online gateway verified ONLY by signed webhook; COD server-enforced (max ₹50,000, valid PIN).
- Demo accounts (staging only): admin@broshop.in/admin123, seller@broshop.in/seller123, customer@broshop.in/customer123.
