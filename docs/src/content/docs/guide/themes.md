---
title: Themes and typography
description: Dusk and Paper themes, the theme studio, contrast checks and embedded fonts.
---
Every card uses named theme tokens instead of raw colors. Nocturne ships two presets, Dusk and Paper, and lets each project override their tokens.

## Dusk and Paper

Dusk is the default dark theme with ink and void surfaces, mist text and iris accents. Paper is its light sibling with cool paper surfaces, graphite text and violet accents. The preview toggle in the top bar changes the stage without touching the card data; the export format decides which theme a file uses.

## Theme studio

Open **Theme studio** from the project menu or the command palette. Pick Dusk or Paper, edit any token with the color picker or its hex field, and reset a single token or the whole theme. Overrides are saved with the project and shared by every card.

The panel shows both Dusk and Paper previews of the active card, so a token change is visible immediately. The theme pair download writes the active card as two standalone SVG files with the current custom tokens.

## Contrast checks

Three checks run live for the theme being edited: text on card, muted text on card and accent on card. A check fails below 4.5:1. Warnings do not block editing, but they are visible at the top of the studio and should be fixed before export.

## Palette from image

In Theme studio choose **Choose image** to pick a local PNG, JPEG, WebP or GIF up to 5 MB. The editor downsamples the image in a canvas, samples opaque pixels, and builds deterministic Dusk and Paper surface and accent tokens with contrast enforced. Values are applied in one undo step and can be reset per token or theme.

Processing stays in the browser: the image is never uploaded, stored in the project or written into exported SVGs. Transparent pixels are ignored and images with no usable color fall back to the default theme palette.

## Typography and font modes

Cards use three families: Fraunces for display serif text, Inter for sans body text and JetBrains Mono for labels, URLs and ASCII art.

| Font mode | Behavior | Typical file size |
| --- | --- | --- |
| Embedded | Default. Inserts base64 WOFF2 subsets for the families the card uses. | Up to about 160 KB |
| System | Uses system font stacks with no embedded data. | Usually under 40 KB |

Switch the mode per card in the inspector under card settings. The embedded subset covers basic Latin, common punctuation and the marks used by the starter templates. Other scripts fall back to system fonts through the font stack.

## Font licenses

Fraunces, Inter and JetBrains Mono are licensed under the SIL Open Font License 1.1. The license texts ship next to the subset files in `packages/core/fonts/` and the fonts are embedded only when the embedded mode is active.

## Related guides

- [Editor](editor/)
- [Blocks](blocks/)
- [Stack and credits](../stack/)
