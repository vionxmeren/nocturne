# Nocturne brand kit

Tagline: **"Cards that compose themselves."**

The logo mark is the Keyline Icons "Moon Haze" glyph (MIT). All artwork in this folder is hand-authored SVG. No AI image generation, no raster stock art, no gradients, shadows or filters.

## Palette

The brand uses the Dusk and Paper theme tokens from `tokens.json` only.

| Token | Dusk | Paper | Use |
| --- | --- | --- | --- |
| Background | Void `#0B0B12` | Paper `#ECECF8` | Banners and cards |
| Surface | Ink `#13131E`, Dusk `#1B1B2D` | Cloud `#DFDFF0` | Stacked card shapes |
| Line | Plum `#262644` | Line `#C6C7E2` | Rules and outlines |
| Accent | Iris `#8085C9`, Lilac `#A9ADE0` | Violet `#4C51A0`, Iris light `#666BBD` | Mark, eyebrows and focus lines |
| Text | Mist `#DDDDF5` | Graphite `#1A1A29` | Display text |
| Muted | Fog `#8E90B8` | Haze `#5C5E87` | Taglines and secondary copy |

Text pairs meet 4.5:1 contrast on their backgrounds for the sizes used.

## Mark

- Keyline Icons "Moon Haze" glyph on a 24 unit grid with a 2 unit stroke and round caps and joins.
- `logo.svg` uses Iris (`#8085C9`). `logo-light.svg` uses Lilac (`#A9ADE0`) for dark surfaces.
- The favicon uses the Lilac mark on an Ink (`#13131E`) rounded square.
- The social preview, Open Graph card, banners and wordmark use the Moon Haze mark in Lilac or Violet alongside a stacked card deck motif.
- The mark is MIT licensed by Keyline Icons (<https://keylineicons.com/icons/moon-haze>); see `THIRD_PARTY_NOTICES.md` at the repository root.

## Files

| Source (`src/`) | Export (`export/`) | Size | Notes |
| --- | --- | --- | --- |
| `logo.svg` | `logo-512.png` | 512 × 512 | Iris mark on transparent |
| `logo-light.svg` | `logo-light-512.png` | 512 × 512 | Lilac mark on transparent |
| `wordmark.svg` | none | 500 × 112 | Moon Haze mark and lowercase `nocturne` |
| `banner-light.svg` | `banner-light.png` | 1280 × 320 | Paper README banner |
| `banner-dark.svg` | `banner-dark.png` | 1280 × 320 | Dusk README banner |
| `social-preview.svg` | `social-preview.png` | 1280 × 640 | GitHub social preview, under 1 MB |
| `og-default.svg` | `og-default.png` | 1200 × 630 | Landing and docs Open Graph image |
| `favicon.svg` | `favicon-64.png` | 64 × 64 | Site favicon |

`npm run brand:export` renders every PNG with `sharp` and copies site assets:

- `docs/public/favicon.svg`, `web/public/favicon.svg`
- `docs/public/brand/logo.svg`
- `docs/public/brand/banner-light.svg`, `docs/public/brand/banner-dark.svg`
- `docs/public/brand/og-default.png`
- `web/public/brand/og-default.png`, `web/public/brand/social-preview.png`

## Typography

- Display and wordmark text use a system serif stack (`Georgia, "Times New Roman", serif`) so the SVG sources render consistently without loading a webfont.
- Eyebrows and technical labels use a monospace stack. Taglines and body copy use a system sans stack.
- The live product UI uses Fraunces, Inter and JetBrains Mono under the SIL Open Font License 1.1; those subset files and licenses live in `packages/core/fonts/`.

## Production rules

- Edit the SVG files in `src/` by hand. They are the source of truth.
- Put `<title>` and `<desc>` on standalone SVGs. Alt text lives in Markdown and HTML and is translated in all three locales.
- Use the Dusk and Paper tokens only. The mark uses `currentColor`.
- Keep the banner layout: mark and wordmark on the left, stacked card deck on the right, with the tagline under the wordmark.
- Keep the social preview and Open Graph card dark and Dusk based, with at least 64 px safe margins and a legible wordmark at 200 px wide.
- Export PNGs at native size and commit them so GitHub and social uploads need no build step.

## Export

Requires Node 24 or newer and installed dependencies.

```sh
npm install
npm run brand:export
```

Output resolution comes from each SVG's width and height attributes.

## Where things are used

- README banner: `<picture>` pointing at `assets/brand/src/banner-light.svg` and `assets/brand/src/banner-dark.svg` in English, Japanese and Simplified Chinese.
- Landing and docs Open Graph metadata: `web/public/brand/og-default.png` and `docs/public/brand/og-default.png`.
- GitHub repository social preview: upload `assets/brand/export/social-preview.png` in repository settings. This step is manual.
- Docs site: `docs/public/favicon.svg`, `docs/public/brand/logo.svg` and `docs/public/brand/og-default.png`.
