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
