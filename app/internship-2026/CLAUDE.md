# app/internship-2026/ — Design Intern Showcase

## Purpose

Showcase page for Tanisha Pathan, Disconnect Madison's design intern. Linked from `/about` and the Footer.

## Files

```
internship-2026/
  page.tsx            → server-rendered page shell
  layout.tsx          → metadata: "Internship 2026 — Tanisha Pathan"
  StickerCarousel.tsx → sticker image carousel (client)
  SocialCarousel.tsx  → social media template carousel (client)
```

## Page Structure

1. **Profile section** — real photo (`public/internship_tanisha.png` via `next/image`), 4-paragraph bio, "View my portfolio" link (first person; `id="portfolio-link"`, Fern-outline styling matching the PayPal donate button)
2. **Sticker designs** — `StickerCarousel` client component
3. **Social media templates** — `SocialCarousel` client component, plus a line about the content calendar/templating guidelines Tanisha also produced
4. **Brand design coming soon** — dashed border box indicating work in progress

## StickerCarousel.tsx

Client Component. State-managed carousel with prev/next arrows and dot indicators.

Sticker images in `public/internship-showcase/`:
- `disconnect to reconnect.png`
- `skip the scroll.png`

Note: filenames have spaces. Reference them exactly as-is in `src` attributes.

## SocialCarousel.tsx

Client Component, same carousel pattern as `StickerCarousel.tsx`. Images: `public/internship-showcase/soc-template-1.png` through `soc-template-4.png`.

## Styling Notes

The `#portfolio-link` element shares a single static Fern-outline rule with the PayPal donate button (`--accent-muted`/`--accent` tokens, see `app/globals.css`) — no amber, no light/dark override (the app is light-only, no `data-theme` or `prefers-color-scheme` anywhere). It's excluded from the global `main a:not(...)` underline rule.

## When to Update

- If Tanisha's bio or portfolio URL changes, edit `page.tsx`
- If new sticker or social template images are added, update the relevant carousel component's array and add the files to `public/internship-showcase/`
- If brand design assets are delivered, replace the "coming soon" placeholder section
