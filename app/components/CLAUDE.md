# app/components/ — Shared Components

All components here are shared across multiple pages. Page-specific components (charts, carousels for a single route) live in their route folder instead.

## Component Catalog

### Navigation & Layout

**`AppShell.tsx`** — Client Component (`'use client'`)
- Props: `totalPledges?: number`, `children`. `app/layout.tsx` fetches the count itself via `getPledgesAction()` and passes it in (this is why the root layout sets `force-dynamic`) — there's no separate wrapper component.
- Nav model is a `GROUPS` array (`learn`, `act`, `events`, `about`), each with an icon (`GroupIcon`) and a flat list of sub-links; edit `GROUPS` to add/move routes rather than hand-editing markup.
- Desktop (`lg:` and up): a collapsible left sidebar (`aside`), togglable between a full 64-wide nav and a 16-wide icon-only "rail" (`renderRailNav()` vs `renderFullNav()`), state held in local `rail` state.
- Mobile (below `lg:`): a hamburger button opens a full-screen drawer (`fixed inset-0 z-50`) with the same `GROUPS` data.
- Top bar shows the `inverted` `Logo` variant and the live pledge count (when `totalPledges` is provided).
- **When adding a route to the nav**, add it to `GROUPS` (both the rail icon set via `GroupIcon` if it's a new top-level group, and the `items` array if it's a sub-link).

**`Footer.tsx`** — Server Component
- 4-column grid: Brand description, Pages, Resources, Get in touch
- **When adding a public route**, add a `<li>` to the Pages column.
- Bottom bar shows "no cookies / no tracking" note.

### Homepage Sections

**`Hero.tsx`** — Server Component
- Homepage hero: headline, 2 body paragraphs, PLEDGE TODAY + TAKE THE QUIZ CTA buttons, nonprofit disclaimer
- The `#pledge-button` id is used in `globals.css` to exclude it from the default link styling.

**`PledgeCounter.tsx`** — Server Component
- Calls `getPledgesAction()` directly (no props)
- Displays 3 counts: reduce / step away / quit for good
- Uses `font-display` for numbers, `text-(--accent-muted)` for reduce count, `text-(--accent-emotional)` for quit count

**`NewsCarousel.tsx`** — Server Component
- Calls `getNewsArticlesAction()` (returns up to 10 articles)
- Horizontal scroll, card per article with image + title
- Returns `null` if no articles
- Uses `link-news` CSS class to override default link styling (no underline, foreground color)

**`KidsCallout.tsx`** — Server Component
- 3-card callout linking to `/learn/kids`, `/learn/dependency`, and one other research page
- Used on the homepage below the hero

### Interactive / Client Components

**`Accordion.tsx`** — Client Component (`'use client'`)
- Exports two named exports: `Accordion` and `AccordionItem`
- Built on Headless UI `Disclosure`
- `AccordionItem` props: `title: string`, `children: React.ReactNode`, `defaultOpen?: boolean`
- Usage: wrap `<AccordionItem>` elements inside `<Accordion>`
- Used on `/faq` and `/help-yourself`

**`HelpYourselfAccordion.tsx`** — Client Component (`'use client'`)
- The accordion content sections for `/help-yourself`
- Separated into its own client component so the page shell stays a Server Component

**`BadgeShare.tsx`** — Client Component (`'use client'`)
- Props: `pledgeAction: string` (`reduce_screen_time` | `take_a_break` | `quit_for_good`)
- Displays the matching badge image (`/badges/badge-*.png`)
- "Share your badge" button: uses Web Share API with file if supported, falls back to download
- "Copy text" button: copies a pre-written share message to clipboard
- Returns `null` for unknown pledge actions
- Shown on `/verify` after successful pledge confirmation

**`ReferralQuestion.tsx`** — Client Component (`'use client'`)
- Props: `token: string` (the verification token, used to associate the answer with the pledge row)
- Shows 5 referral source options as pill buttons
- On select (non-other): immediately calls `submitReferralAction` server action
- "Other" option shows a text input; submits on Enter or button click
- Shows a thank-you message after submission
- Shown on `/verify` after successful pledge confirmation

**`FlyerCarousel.tsx`** — Client Component (`'use client'`)
- Exports type `Flyer = { file: string; name: string; description: string }`
- Props: `flyers: Flyer[]`, `aspectRatio?: string` (default `'8.5 / 11'` for letter-size PDFs, `'3.5 / 2'` for cards)
- Renders PDFs as `<iframe>` previews inside scrollable card carousel
- Left/right arrow buttons (desktop only), dot pagination indicators
- Scroll amount: 408px (384px card + 24px gap)
- Used on `/grow` for color flyers, B&W flyers, and hand-out cards

**`Logo.tsx`** — Server Component
- Props: `variant` (`primary | secondary | wordmark | icon | mono | inverted`), `height`, `alt`, `bare`, `priority`
- Renders the matching pre-colored SVG from `public/brand/logos/` via `next/image`; enforces clear-space via a padding wrapper (`bare` opts out)
- Pick the variant by background: forest variants on cream, `inverted` (cream) on forest. Used: `inverted` in `AppShell`'s top bar, `primary` in `Footer`. See BRAND.md.

**`TiltWrapper.tsx`** — Client Component (`'use client'`)
- Props: `children: React.ReactNode`, `className?: string`
- Wraps any element with a CSS 3D tilt effect on hover/touch using `requestAnimationFrame`
- Uses `perspective(900px) rotateX/Y` up to ±10deg, dynamic box-shadow
- Resets smoothly on mouse leave

**`LogoutButton.tsx`** — Client Component (`'use client'`)
- No props
- Signs out via `supabase.auth.signOut()` using the browser Supabase client
- Redirects to `/login` on success
- Used on admin pages

**`DistractedDrivingChart.tsx`**
- Small bar chart (NHTSA teen-driver distracted-driving stats), rendered inside `LearnGrid.tsx`'s card-detail modal (dynamically imported, `ssr: false`), not directly on any `/learn/*` sub-page
- Static brand-color constants (light-only theme; Recharts needs literal hex values, not CSS custom properties), no runtime color-reading effect

**`Doodle.tsx`** — Server Component
- Props: `src: string` (filename under `public/brand/elements/`), `className: string`
- Decorative, `aria-hidden`, `xl:` and up only — small hand-drawn accent images scattered around page layouts

**`LearnGrid.tsx`** — Client Component (`'use client'`)
- Renders the `/learn` hub as a filterable, interactive card grid (category filter buttons + a Headless UI `Dialog` modal per card) rather than a plain static list
- Card detail modal can embed a chart (e.g. `DistractedDrivingChart`, dynamically imported)

## Styling Notes

- All components use Tailwind utility classes inline (no extracted CSS classes)
- Light-only brand theme. Use the semantic tokens (`text-(--accent)`, `text-(--accent-muted)`, `bg-(--surface)`, `border-(--border-subtle)`, etc.) or the named utilities (`bg-cta`, `text-on-cta`, `bg-forest`, `text-cream`). Never use raw Tailwind palette colors (`emerald-*`, `amber-*`, `gray-*`, `white`, `black`) or `dark:` variants. Full reference: `BRAND.md` and `/style-guide`.
- Primary CTAs are lime fill + forest text (`bg-cta text-on-cta`); secondary/ghost actions use forest/fern. Emotional accents (quotes) use `--accent-emotional` (blush) or `font-accent`.
- The PayPal/portfolio links (`#paypal-donate-button`, `#portfolio-link`) use a static Fern-outline rule in `globals.css`.
- The `globals.css` `main a:not(...)` rule applies underline + accent color to all links in `<main>`. To opt out, add the element's id to the `:not()` list, or use the `.link-news` or `.link-card` CSS classes.
