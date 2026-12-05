# Disconnect Society — Project Brief

## What It Is
Disconnect Society is a grassroots community project based in Madison, WI that encourages people to intentionally reduce or eliminate their use of algorithm-driven social media. It is a registered 501(c)(3) nonprofit, not a business, political organization, or product. It is a self-directed civic experiment operated by one person with no meaningful budget, no staff, and no investors.

## The Website (disconnectsociety.org)
The site is a Next.js application built and maintained by the founder. It does not use cookies or track visitors. Key pages:

- **/** — Landing page with mission summary, "Join us" (mailing list) + "Take the quiz" CTAs, and curated news links about social media harms, the ongoing addiction trial, data center environmental impacts, etc.
- **/learn** — Summary of research findings on how algorithm-driven social media affects mental health: depression/anxiety, sleep disruption, attention/focus, loneliness, body image, polarization/outrage, and environmental costs of data centers. Ends with a section on what improves when people step away.
- **/learn/kids** — Research specifically on how social media and screen time affect children and adolescents. A key concern of the project.
- **/learn/dependency** — Deep dive on device dependency: cognitive offloading, the Google Effect, GPS and spatial memory, phone presence effects, and AI.
- **/help-yourself** — Practical guide with strategies for reducing screen time, changing habits, and making the change stick.
- **/faq** — Frequently asked questions covering who the project is for, what counts as social media, how mailing-list email is used, the name's meaning, the hypocrisy question, and how to get involved. Uses the shared Accordion component.
- **/quiz** — A 10-question self-reflection quiz ("Is social media affecting you?"). No account needed, nothing recorded. Scores produce one of three result levels (low/medium/high) with tailored messaging and links to relevant pages. Displayed as a prominent secondary CTA on the homepage alongside the mailing-list button.
- **/join** — The core action: single opt-in mailing-list sign-up (`NewsletterSignup`). The same form is embedded on `/events` and `/grow`. New subscribers get one welcome email. Addresses are never shared.
- **/pledge, /verify** — Retired in December 2026 (the pledge confused visitors and got in the way of list sign-ups). Both permanently redirect to `/join` via `next.config.ts`, because printed flyers, shared posts and old verification emails still link to them.
- **/sources** — Citations for all research claims made on the site.
- **/about** — The founder's personal story: noticed negative changes in themselves (isolation, anxiety, anger, lost time, difficulty focusing), started deleting accounts one by one, and found life improved. Started the project to help others do the same.
- **/grow** — Asks visitors to spread the word, print/post flyers (PDF available), and get in touch if they want to help. Notes a specific need for graphic designers and community organizers.
- **/contact** — Contact form.

## Tone & Values
- Research-driven but accessible — cites clinical studies and longitudinal research without being academic
- Non-judgmental — "not a moral purity test," voluntary, self-directed
- Personal and authentic — founded from lived experience, not ideology
- Anti-attention-economy, not anti-technology — the problem is algorithm-driven social media specifically, not the internet or technology broadly
- Community-oriented — emphasizes reconnecting with the real world and local community
- Nonpartisan — not affiliated with any political party, company, or competitor

## Constraints
- One person operating the project
- Little to no budget
- Founder's background is in software/web development
- Limited design expertise (acknowledged on the /grow page)
- No prior experience in community organizing or growing a social movement
- Based in Madison, WI with hopes to eventually expand beyond Dane County
- Hopes to eventually partner with local businesses and organizations

## Current State (as of Feb 2026)
- The pledge system was retired in December 2026; the site now points people to the mailing list, donating and events. The legacy `pledges` table is kept untouched in Supabase but nothing reads it. Opted-in pledgers were copied into `newsletter_subscribers` (`source = 'pledge'`).
- One flyer design available (general purpose PDF)
- Registered 501(c)(3) nonprofit
- No partnerships yet
- The social media addiction trial (Meta et al.) is actively in the news, creating a favorable environment for the project's message

## Tech Stack

- Next.js 16 (App Router) with React 19 and TypeScript (strict mode)
- Tailwind CSS v4 (`@import "tailwindcss"`, `@theme inline` for design tokens)
- Headless UI (`@headlessui/react`) for accessible form components
- Supabase — PostgreSQL database + auth (see Database Schema below for the full table list); a scoped Supabase MCP server (`.mcp.json`) is available for direct schema/data access
- Resend — email (mailing-list welcome email and broadcasts, event emails, contact form)
- Recharts — data visualisation on `/learn/kids`
- npm as the package manager

## Commands

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — run ESLint

## Project Structure

This tree is a partial, illustrative sketch from early in the project and has not kept pace with new routes (the `events/*`, `admin/*` admin flows, `breathe`, `donate`, `internship-2026`, etc.). For the authoritative, current route list see `app/CLAUDE.md`'s Page Inventory table and each route's own `CLAUDE.md`.

```
app/
  layout.tsx                        # Root layout (fonts, nav, Footer)
  page.tsx                          # Home (Hero, KidsCallout, NewsCarousel)
  globals.css                       # Brand tokens (two-tier), light-only theme, Tailwind v4, external link icon
  not-found.tsx                     # 404 page
  robots.ts                         # robots.txt config
  sitemap.ts                        # XML sitemap
  about/page.tsx                    # Founder story and mission
  contact/page.tsx                  # Contact form (client)
  contact/layout.tsx                # Contact page metadata layout
  grow/page.tsx                     # Community growth / flyer downloads
  help-yourself/page.tsx            # Practical guide with accordion
  learn/page.tsx                    # "The cost of social media" overview
  learn/kids/page.tsx               # Research on social media and children
  learn/kids/ChartsWrapper.tsx      # Dynamic imports for Recharts (client-only)
  learn/kids/PlatformUsageChart.tsx # Horizontal bar chart — platform usage by teens
  learn/kids/TeenDepressionChart.tsx # Area chart — CDC depression trends 2009–2023
  learn/dependency/page.tsx         # Device dependency and cognitive effects
  faq/page.tsx                      # Frequently asked questions (accordion, server component)
  quiz/page.tsx                     # Self-reflection quiz — 10 questions, scored results (client)
  quiz/layout.tsx                   # Quiz page metadata layout
  join/page.tsx                     # Mailing-list sign-up
  sources/page.tsx                  # Academic citations
  add-news/page.tsx                 # Admin: add news articles by URL (auth required)
  login/page.tsx                    # Admin login (client)
  dev/page.tsx                      # Dev/staging: news article and event-registration manager
  components/
    AppShell.tsx                    # Top bar + collapsible sidebar/rail nav + mobile drawer (client)
    Footer.tsx                      # Footer with Pages / Resources / Contact columns
    Hero.tsx                        # Homepage hero section with CTA
    NewsCarousel.tsx                # Horizontal news article carousel (server)
    KidsCallout.tsx                 # 3-card callout linking to research sub-pages
    NewsletterSignup.tsx            # Single opt-in mailing-list form (client), used on /join, /events, /grow
    Accordion.tsx                   # Reusable Headless UI disclosure component
    HelpYourselfAccordion.tsx       # Accordion content for /help-yourself
    Logo.tsx                        # Brand logo component (variant + height, clear-space)
lib/
  actions.ts                        # All server actions ('use server')
  metadata.ts                       # Site config and full SEO metadata (OG, Twitter)
  supabase.ts                       # Server-side Supabase client (secret key)
  supabase-auth.ts                  # Supabase SSR auth client for Server Components
  supabase-browser.ts               # Supabase browser client (public key)
middleware.ts                       # Redirects unauthenticated visitors to /login; see matcher for the full protected-route list
public/
  flyers/                           # Flyer PDFs (color and -bw black-and-white variants)
  not-business-cards/               # Small hand-out card PDFs
```

## Conventions

### Routing & Components
- File-based routing via App Router (`page.tsx` per route)
- Server Components by default; use `'use client'` only when client interactivity is required
- Server Actions use `'use server'` directive in `lib/actions.ts`
- Form state management via React 19's `useActionState`
- Default exports for all page and component files
- Components live in `app/components/`; shared logic in `lib/`

### Styling
- Inline Tailwind utility classes directly on elements (no extracted component classes)
- Two-tier design tokens (brand primitives + semantic) defined as CSS custom properties in `globals.css` `:root` and surfaced to Tailwind via `@theme inline`. Use semantic tokens in components (`--accent`, `--accent-muted`, `--cta-bg`, etc.); never raw Tailwind palette colors. Full reference: `BRAND.md` and the `/style-guide` route.
- **Light-only brand theme.** No dark mode: no `dark:` utilities, no `prefers-color-scheme` blocks, no `data-theme`.
- Three brand faces via `next/font/local`: `--font-display` (Built Titling), `--font-body` (Raleway), `--font-accent` (Sue Ellen Francisco). Use the `font-display`/`font-body`/`font-accent` utilities.

### Accessibility
- Target: WCAG 2.4 (Navigable) compliance — covers bypass blocks, page titles, focus order, link purpose, headings/labels, focus visibility, and more. Key rules: all link text must be descriptive (never "link", "here", or "click here"); pages must have meaningful titles; focus order must be logical; focus must be visible
- Contrast ratios: 4.5:1 minimum for normal text, 3:1 for large text (18pt+ or 14pt+ bold) and UI components
- Use WAVE (wave.webaim.org) for manual auditing
- Semantic HTML elements (`nav`, `main`, `header`, `footer`)
- ARIA attributes: `aria-label`, `aria-labelledby` on interactive and landmark elements
- Accessible form controls via Headless UI (`Field`, `Label`, `RadioGroup`, etc.)

### Code Style
- TypeScript with strict mode enabled
- Path alias `@/*` maps to the project root
- No explicit return types on React components
- Functional components only (no classes)

### Copy & Tone
- Avoid em dashes (—) in copy. They have become a recognizable marker of AI-generated text and the site's voice should feel human and personal. Use commas, colons, semicolons, parentheses, or restructured sentences instead.

### Current State
- Database: Supabase PostgreSQL — see the Database Schema section below for the full table list (`pledges` (legacy, unused), `news_articles`, `events`, `event_registrations`, `email_drafts`, `newsletter_subscribers`)
- Auth: Supabase Auth (password-based) protects `/add-news`, `/dev`, `/events/add`, `/events/email`, `/events/email/preview`, and `/admin/newsletter` via `middleware.ts`; `createServerAuthClient()` in `lib/supabase-auth.ts` handles SSR cookie-based sessions
- Email: Resend sends the mailing-list welcome email, newsletter and event broadcasts, event registration emails and contact form messages, all from `hello@disconnectmadison.org`
- Bot protection: honeypot field plus email validation on the mailing-list form. No Turnstile (it is not used anywhere).
- OG/Twitter metadata is complete in `lib/metadata.ts`
- All pages are fully implemented

---

## Architecture

### System Overview

```mermaid
graph TB
    subgraph Browser["Browser"]
        Visitor["Public Visitor"]
        Admin["Admin User"]
    end

    subgraph Vercel["Vercel"]
        Middleware["middleware.ts\nAuth guard"]
        subgraph App["Next.js App Router"]
            Public["Public Pages\n/, /learn, /join, /quiz\n/donate, /events, etc."]
            Protected["Protected Pages\n/add-news, /dev, /events/add,\n/events/email, /admin/newsletter"]
            Actions["lib/actions.ts\nServer Actions"]
        end
    end

    Supabase[("Supabase\nPostgreSQL + Auth")]
    Resend["Resend\nEmail API"]
    Wayback["Wayback Machine\n(non-blocking archival)"]

    Visitor --> Public
    Admin --> Middleware
    Middleware -->|"valid session"| Protected
    Middleware -->|"no session"| Login["/login redirect"]
    Public --> Actions
    Protected --> Actions
    Actions --> Supabase
    Actions --> Resend
    Actions -.->|"non-blocking"| Wayback
```

### Database Schema

All tables below are live and migrated. A Supabase MCP server (`.mcp.json`, scoped to this project via `project_ref`) is available for direct schema/data access and migrations — see `supabase/*.sql` for the migration history (run manually in the Supabase SQL editor, or via the MCP's `apply_migration`).

```mermaid
erDiagram
    pledges {
        uuid id PK "LEGACY: retired Dec 2026, kept for history, nothing reads it"
        text email
        text pledge_action "reduce_screen_time|take_a_break|quit_for_good"
        boolean confirmed
        uuid verification_token UK
        boolean newsletter_opt_in
        text referral_source
        timestamptz created_at
    }

    news_articles {
        uuid id PK
        text url UK
        text title
        text image_url
        text archived_url
        timestamptz created_at
    }

    events {
        uuid id PK
        text title
        text description
        timestamptz date
        timestamptz end_date
        text location_name
        text location_address
        boolean registration_required
        integer capacity
        text cover_image_url
        boolean published
        timestamptz created_at
        timestamptz updated_at
    }

    event_registrations {
        uuid id PK
        uuid event_id FK
        text name
        text email
        integer guest_count
        uuid cancellation_token UK
        boolean waitlisted
        boolean cancelled
        timestamptz created_at
    }

    email_drafts {
        uuid id PK
        uuid event_id FK
        text event_title
        text subject
        text preview_text
        text body_markdown
        text cta_text
        text cta_url
        text body_html
        text status "draft|sent"
        timestamptz created_at
        timestamptz sent_at
    }

    newsletter_subscribers {
        uuid id PK
        text email UK
        text source
        timestamptz created_at
    }

    events ||--o{ event_registrations : "has registrations"
    events ||--o{ email_drafts : "can generate"
```

`newsletter_subscribers` holds manually-collected addresses (e.g. paper sign-up sheets) that aren't tied to any event; see `lib/CLAUDE.md`. All tables have RLS enabled with zero policies — the app only ever talks to them via the service-role key in `lib/supabase.ts`, so RLS just blocks the anon-key REST API from seeing them by default. Follow this same pattern for any new table.