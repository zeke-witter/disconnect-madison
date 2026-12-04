#!/usr/bin/env bash
# Render page 1 of every flyer/card PDF to a PNG preview for /grow.
# FlyerCarousel shows these images instead of embedding the PDFs: browsers on
# Android never render PDFs inside an <iframe>, and our CSP (frame-src,
# frame-ancestors 'none') blocks it everywhere else.
#
# Preview path convention: public/<dir>/<name>.pdf -> public/<dir>/previews/<name>.png
# Re-run after adding or changing a PDF:  npm run flyer-previews
# Requires poppler's pdftoppm (macOS: brew install poppler).
set -euo pipefail
cd "$(dirname "$0")/.."

for dir in public/flyers public/not-business-cards; do
    mkdir -p "$dir/previews"
    for pdf in "$dir"/*.pdf; do
        name="$(basename "$pdf" .pdf)"
        # 768px wide = 2x the 384px carousel card, sharp on high-DPI screens
        pdftoppm -png -f 1 -l 1 -singlefile -scale-to-x 768 -scale-to-y -1 "$pdf" "$dir/previews/$name"
        echo "$dir/previews/$name.png"
    done
done
