# Pricing slide — before / after

## Before

- Pricing screenshot and comparison table were side-by-side; the table was easy to miss below the fold.
- Comparison strings could duplicate billing units (`$0/month/mo`, `$30/user/month/seat/mo`).
- Screenshot area used rigid viewport heights and gray padding.
- PPTX placed the table beside a cramped screenshot; long plan lists risked spilling past the slide.

## After

- **Vertical hierarchy:** competitor header → full-width comparison table → pricing screenshot → existing filmstrip.
- **Table-first:** 14px body, 12px headers, ~44px rows, tabular numerals, change icons + text, no desktop horizontal scroll (`table-fixed` within `max-w-5xl`).
- **Shared formatter:** `src/core/format-display-price.ts` for web, persisted rows, and PPTX.
- **Screenshot:** natural aspect ratio, white card, click-to-zoom lightbox (Esc).
- **PPTX:** native table above contained screenshot; same persisted `comparisonRows` model.

Screenshots: capture into this folder after Docker rebuild (`npm run docker:rebuild`) and hard-refresh `http://127.0.0.1:3010`.