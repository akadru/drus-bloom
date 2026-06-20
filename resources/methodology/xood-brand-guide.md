# Xood brand guide — extracted from `Xood logo guideline.ai` (Apr 2026)

This is the canonical visual identity for Xood and, by extension, for Blooming OS (which is Xood's internal operating system). The Bloom Growth methodology trademarks remain attributed to Winter International LLC; the **product visual identity is Xood's**.

## Color palette

| Name | HEX | RGB | CMYK | Use |
|---|---|---|---|---|
| **Xood Blue** | `#105AFF` | `16, 90, 255` | `81 64 0 0` | Primary brand color. CTAs. Active states. Links. |
| **Xood Deep Blue** | `#1E31A8` | `16, 52, 166` | `100 89 0 0` | Secondary brand color. Hover/pressed states. Section labels. Headers. |
| **Xood Orange** | `#FF5900` | `255, 89, 0` | `0 80 98 0` | Accent. Warnings. Off-track status. "AI era" energy. |
| **Xood Grey** | `#0C1B21` | `12, 27, 33` | `83 67 62 75` | Background. Near-black. |

Tints at 80% / 60% / 40% / 20% are blessed for each color (per brand guide swatch sheet).

**Note:** the brand has 4 colors. It does not include a "success green." For Blooming OS we use **Xood Blue for success/on-track** (positive states) and **Xood Orange for warning/off-track**, keeping the palette tight. Hard errors use a utility red (`#FF3B30`, iOS standard) since red is unambiguously "danger" in dashboards.

## Typography

**Primary typeface:** Google Sans Flex
**Weights used:** Black/Bold (headlines) · Semibold (sub-tagline) · Light (body) · Extra Light (notes)

**Practical implementation note:** Google Sans Flex is Google's flagship variable typeface. It is not yet reliably available via Google Fonts npm packaging. The Blooming OS implementation uses **DM Sans** (an open Google font in the same geometric humanist family) as the loaded font, with Google Sans Flex referenced first in the CSS font-family stack so it gets used automatically when locally installed.

If Xood acquires a license to embed Google Sans Flex directly, swap the next/font import in [website/app/layout.tsx](../../website/app/layout.tsx) and remove DM Sans.

## Logo rules

- **Primary logo (full lockup):** safe area = 1/4 of logo width on all sides. Min size: 56px digital / 20mm print.
- **Brandmark (icon only):** safe area = 1/3 of logo width. Min size: 30px digital / 8mm print.
- On **light backgrounds:** primary color version or black.
- On **dark backgrounds:** white version.

## Logo do-nots

1. Don't place on busy/complex backgrounds where logo isn't visible.
2. Don't place on photo with too much detail.
3. Don't place on flat backgrounds with poor contrast.
4. Don't recolor the logo or its elements outside the brand palette.
5. Don't apply effects (shadows, glows, distortions) that hurt legibility.
6. Don't change proportions or rearrange elements.
7. Don't deform the logo.
8. Don't rotate the logo.
9. Don't change the typography in the logo.
10. Don't reduce opacity or color saturation.
11. Don't violate the safe area.

## Brand voice cues

The brand guide pages use:
- **"THE FUTURE IS NOW"** (Xood tagline)
- **"WELCOME TO AI ERA"** (header copy)
- Bilingual EN/VI for all sections
- Tone: confident, modern, AI-forward

Lorem ipsum body text is shown in **Light** weight.

## What this replaces in Blooming OS

The previous "Dru Nguyen Web Style Guide" (French Lime / Dark Jungle Green / Myrtle Green / Tea Green / Pastel Blue / Anti-Flash White + Outfit typeface) is **superseded** by the Xood guide. Components should use the Xood palette via the semantic CSS variables defined in [website/app/globals.css](../../website/app/globals.css):

| Old Dru Nguyen token | New Xood token |
|---|---|
| French Lime → primary CTA | **Xood Blue `#105AFF`** |
| Dark Jungle Green → bg | **Xood Grey `#0C1B21`** |
| Myrtle Green → links / section labels | **Xood Deep Blue `#1E31A8`** |
| Tea Green → soft positive bg | replaced by **Xood Blue tints** or **success token** |
| Pastel Blue → muted text | **white at 55% opacity** |
| Anti-Flash White → fg | unchanged (`#F2F2F2`, basically the same) |
| Outfit | **DM Sans** (Google Sans Flex when available) |

The legacy Dru Nguyen voice rules (no em dashes, no all-caps, no corporate jargon) are **kept** — voice and visual identity are independent.
