---
title: FAQ
description: Common questions about the Nocturne editor, privacy, fonts and README cards.
---
Short answers to the questions that come up most often while using Nocturne.

## Is Nocturne free?

Yes. The code and documentation are MIT licensed. Bundled fonts are under the SIL Open Font License 1.1 and the third-party notices list every component and library.

## Where are my projects stored?

Projects are saved in localStorage in this browser. Nothing is uploaded. Export a backup from the project menu before clearing site data or moving to another device.

## Does Nocturne need a GitHub token?

No. Public profile data and repositories load without a token. A token is optional and only adds the real contribution calendar and a higher API limit.

## Can I use Japanese or Chinese text in cards?

Yes. Text layout handles CJK line breaking. Embedded font subsets cover basic Latin; other scripts fall back to the system font stack, so the exported SVG still shows the text on systems with those fonts.

## Will animated SVGs work in a GitHub README?

Exported SVGs use CSS animations and SMIL count-up frames with no scripts. GitHub serves them as images, so animations play passively on load. Use the Static toggle when you need a still card.

## Why does a README show an old card after publishing?

GitHub serves README images through its camo proxy, which caches images. A refreshed or republished SVG can take a while to appear. Renaming the file or waiting for the cache to expire forces a fresh fetch.

## Do share links include my images?

No. Embedded image data is removed from share links because it would make the URL very long. Use the project bundle or a `.nocturne.json` backup when a project contains images.

## Why do embedded fonts make files larger?

Embedded mode includes base64 WOFF2 subsets for the font families a card actually uses. Switch a card to system font mode when file size matters more than identical rendering everywhere.

## How do I refresh cards automatically?

Publish or export the cards config and workflow, then let the Nocturne Action run on its daily schedule or trigger it manually. It fetches fresh GitHub data, renders the configured cards and commits only changed SVG files in one commit. Unchanged runs create no commit. See [Action and CLI](action/) for inputs, outputs and local commands.

## How do I report a bug?

Open an issue on GitHub with the project backup, browser and the steps you took. Do not paste tokens or private data into an issue.

## Related guides

- [Editor](editor/)
- [Themes and typography](themes/)
- [Data and GitHub](data/)
