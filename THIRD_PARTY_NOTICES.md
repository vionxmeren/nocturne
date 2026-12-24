# Third-party notices

Nocturne's own code and documentation are released under the MIT License in `LICENSE`. The web editor and site include the third-party software listed below. Development-only tools (TypeScript, Vitest, Testing Library, jsdom, markdownlint and similar) are not redistributed in the built site; their licenses remain in `node_modules`.

## Vendored source

### beUI

The files under `web/src/components/beui/` are copied from the free beUI component library at <https://beui.dev> (registry detail JSON at `https://beui.dev/r/<slug>`) on 2026-12-24. The per-file source slug, registry version and local adaptations are recorded in `web/src/components/beui/MANIFEST.md`. beUI Pro (paid) is not used.

- Copyright (c) beUI (Saurabh, <https://beui.dev>)
- License: MIT

## Runtime libraries

| Package | Version | License | Copyright notice |
| --- | --- | --- | --- |
| `@keyline-icons/react` | 4.0.1 | MIT | Copyright (c) Keyline Icons (<https://keylineicons.com>). Nocturne's logo is the Moon Haze glyph (<https://keylineicons.com/icons/moon-haze>). |
| `motion` | 15.0.3 | MIT | Copyright (c) 2024 Motion B.V. (<https://motion.dev>) |
| `uisfx` | 0.4.0 | MIT code, CC0 1.0 audio | Copyright (c) 2026 Yuki Capital |
| `tailwindcss` and `@tailwindcss/vite` | 4.3.5 | MIT | Copyright (c) Tailwind Labs, Inc. |
| `astro` | 7.5.2 | MIT | Copyright (c) withastro |
| `@astrojs/react` | 7.1.11 | MIT | Copyright (c) withastro |
| `react` and `react-dom` | 19.3.1 | MIT | Copyright (c) Meta Platforms, Inc. and affiliates |
| `zustand` | 5.1.1 | MIT | Copyright (c) 2019 Paul Henschel |
| `@floating-ui/dom` | 1.8.1 | MIT | Copyright (c) Floating UI contributors |
| `@tanstack/react-virtual` | 3.15.4 | MIT | Copyright (c) Tanner Linsley |
| `clsx` | 2.1.1 | MIT | Copyright (c) Luke Edwards |
| `tailwind-merge` | 3.7.3 | MIT | Copyright (c) Dany Castillo |
| `class-variance-authority` | 0.7.1 | MIT | Copyright (c) Joe Bell |
| `zod` (used by `@nocturne/core`) | 4.1.12 | MIT | Copyright (c) Colin Dunklau and contributors |

## MIT License text

The following terms apply to beUI, Keyline Icons, Motion, Tailwind CSS, Astro, React, Zustand, Floating UI, TanStack Virtual, clsx, tailwind-merge, class-variance-authority, zod and the MIT-licensed code in UI SFX.

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## UI SFX audio

UI SFX audio files under `node_modules/uisfx/sounds/` are dedicated to the public domain under Creative Commons CC0 1.0 Universal. Nocturne uses the `uisfx` Web Audio runtime, which synthesizes cues locally at runtime, so no audio files are copied into the built site. The CC0 dedication applies to any audio files from that package redistributed later.

## Fonts

The web editor does not bundle font binaries yet. It uses the following planned and referenced families with system fallbacks:

- Fraunces: SIL Open Font License 1.1
- Inter: SIL Open Font License 1.1
- JetBrains Mono: SIL Open Font License 1.1 (the existing brand export font under `assets/brand/fonts/` ships with its `OFL.txt`)

When pre-subset WOFF2 files are added for the embedded card font mode, their OFL license files will ship alongside them and be listed here with their source files.
