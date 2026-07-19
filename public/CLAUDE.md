# public/ — Static Assets

All files here are served at the root URL path (e.g., `public/favicon.ico` → `/favicon.ico`).

## Directory Structure

```
public/
  badges/
    badge-reduce.png         → pledge badge: reduce screen time
    badge-step-away.png      → pledge badge: step away / take a break
    badge-quit.png           → pledge badge: quit for good
  brand/
    logos/                   → pre-colored logo SVGs (Primary, Secondary, Wordmark, Icon, Inverted, Monochrome, Favicon), used by Logo.tsx
    elements/                → decorative doodle PNGs (leaf/wave/blob/arch/stones/grass/path/sun/rainbow/landscape/seaweed/misc, each in several color variants), used by Doodle.tsx and app/links/page.tsx
  flyers/
    flyer-*.pdf              → color flyers (one per venue type)
    flyer-*-bw.pdf           → black and white versions
  not-business-cards/
    card-leaf.pdf            → small two-sided hand-out card
  internship-showcase/
    disconnect to reconnect.png   → sticker design (filename has spaces)
    skip the scroll.png           → sticker design (filename has spaces)
    soc-template-1.png            → social media template, used by SocialCarousel.tsx
    soc-template-2.png
    soc-template-3.png
    soc-template-4.png
  internship_tanisha.png     → internship intern's profile photo, used by app/internship-2026/page.tsx
  paypal-qr.png               → PayPal donate QR code
  favicon.ico
  favicon-16x16.png
  favicon-32x32.png
```

There is no static OG image file — `og:image`/Twitter card images are generated dynamically by `app/opengraph-image.tsx` (see `lib/metadata.ts`).

## Flyer Naming Convention

Color flyers: `flyer-{type}.pdf`
B&W flyers: `flyer-{type}-bw.pdf`

Current types: `generic`, `neighbors`, `bartrivia`, `mindfulness`, `bookstore`, `coffee`, `mentalhealth`, `pets`, `epic`, `church`

When a new flyer pair is added:
1. Add both the color and `-bw` PDF to `public/flyers/`
2. Add entries to both `colorFlyers` and `bwFlyers` arrays in `app/grow/page.tsx`

## Badges

Referenced in `app/components/BadgeShare.tsx` via the `BADGE_MAP`. If badge images are updated, keep the same filenames or update the map.

## Sticker Images

Referenced in `app/internship-2026/StickerCarousel.tsx`. Filenames contain spaces — reference them as-is in `src` attributes (Next.js handles URL encoding automatically via `<Image>`). Do not rename them without updating the component.

## Social Media Template Images

`soc-template-1.png` through `soc-template-4.png`, referenced in `app/internship-2026/SocialCarousel.tsx`. Same carousel pattern as the stickers above, just a separate component/array.
