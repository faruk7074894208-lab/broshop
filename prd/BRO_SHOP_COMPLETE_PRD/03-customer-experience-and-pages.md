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
