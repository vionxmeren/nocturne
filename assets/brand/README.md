# Nocturne brand kit

> Status (2026-12-24): Nocturne's logo is the Keyline Icons "Moon Haze" glyph (MIT). It is used by the web editor, landing page, `logo.svg`, `logo-light.svg` and `favicon.svg`. The banner, wordmark, Open Graph and social preview sources still hold the earlier template artwork and will be redrawn for Nocturne in the brand phase.

Tagline: **"Cards that compose themselves."**

The logo mark is the Keyline Icons "Moon Haze" glyph (MIT). The remaining artwork in this folder is hand-authored SVG from the template. No AI image generation, no raster stock art.

## Palette

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| Ink | `#0A0A0A` | `#FAFAFA` | Text, marks, accents |
| Paper | `#FAFAFA` | `#0A0A0A` | Backgrounds |
| Muted | `#737373` | `#A3A3A3` | Taglines, secondary text |
| Line | `#E5E5E5` | `#262626` | Rules, staff lines |

Use only these tokens. No extra colors, gradients, shadows, or filters. Text pairs pass 4.5:1 contrast in both themes.

## Mark

- Keyline Icons "Moon Haze" glyph on a 24 unit grid with a 2 unit stroke and round caps and joins.
- Drawn with `currentColor` so it can sit on dark or light surfaces.
- `logo.svg` uses Iris (`#8085C9`). `logo-light.svg` uses Lilac (`#A9ADE0`) for dark surfaces.
- Favicon uses the Lilac mark on an Ink (`#13131E`) rounded square.
- The mark is MIT licensed by Keyline Icons (<https://keylineicons.com/icons/moon-haze>); see `THIRD_PARTY_NOTICES.md` at the repository root.
- Banner, wordmark-style text, Open Graph and social preview artwork still show the earlier template mark and copy; they will be redrawn for Nocturne in the brand phase.

## Files

| Source (`src/`) | Export (`export/`) | Size | Notes |
| --- | --- | --- | --- |
| `logo.svg` | `logo-512.png` | 512×512 | Ink mark on transparent |
| `logo-light.svg` | `logo-light-512.png` | 512×512 | Paper mark on transparent |
| `wordmark.svg` | none | 470×112 | Outlined lowercase `prelude` |
| `banner-light.svg` | `banner-light.png` | 1280×320 | Light README banner |
| `banner-dark.svg` | `banner-dark.png` | 1280×320 | Dark README banner |
| `social-preview.svg` | `social-preview.png` | 1280×640 | GitHub social preview, under 1 MB |
| `og-default.svg` | `og-default.png` | 1200×630 | Docs Open Graph image |
| `favicon.svg` | `favicon-64.png` | 64×64 | Docs favicon |

`npm run brand:export` also copies site assets to `docs/public/`:

- `docs/public/favicon.svg`
- `docs/public/brand/logo.svg`
- `docs/public/brand/banner-light.svg`
- `docs/public/brand/banner-dark.svg`
- `docs/public/brand/og-default.png`

## Typography

- Display and outlined text uses **JetBrains Mono Medium** under the SIL Open Font License 1.1.
- Font file: `fonts/JetBrainsMono-Medium.ttf`. License: `fonts/OFL.txt`.
- The wordmark and banner and Open Graph text are converted to SVG paths, so they render the same everywhere without loading a font.
- Live docs text falls back to `ui-monospace` for display and system sans for body prose.

## Production rules

- Edit the SVG files in `src/` by hand. They are the source of truth.
- Put `<title>` and `<desc>` on standalone SVGs. Alt text lives in Markdown and HTML and is translated in all three locales.
- Use the palette tokens only. The mark uses `currentColor`.
- Keep the banner layout: mark on the left, wordmark and tagline, three staff lines fading to the right in three opacity steps.
- Keep the social preview and Open Graph card dark, with 64 px safe margins, legible at 200 px wide.
- Export PNGs at native size and commit them so GitHub and social uploads need no build step.

## Export

Requires Node 24 or newer and installed dependencies.

```sh
npm install
npm run brand:export
```

The script uses `sharp` to render every SVG in `src/` to `export/` and refresh the docs copies. Output resolution comes from each SVG's width and height attributes.

## Where things are used

- README banner: `<picture>` pointing at `assets/brand/src/banner-light.svg` and `assets/brand/src/banner-dark.svg`.
- GitHub repository social preview: upload `assets/brand/export/social-preview.png` in repository settings. This step is manual.
- Docs site: `docs/public/favicon.svg`, `docs/public/brand/logo.svg`, and `docs/public/brand/og-default.png`.
