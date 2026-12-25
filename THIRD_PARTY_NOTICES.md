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
| `@keyline-icons/react` | 4.0.1 | MIT | Copyright (c) Keyline Icons (<https://keylineicons.com>). Nocturne's logo is the Moon Haze glyph (<https://keylineicons.com/icons/moon-haze>). The card icon block embeds path data for an allowlist of ten Keyline icons in `packages/core/src/blocks/iconPaths.ts`. |
| `motion` | 15.0.3 | MIT | Copyright (c) 2024 Motion B.V. (<https://motion.dev>) |
| `uisfx` | 0.4.0 | MIT code, CC0 1.0 audio | Copyright (c) 2026 Yuki Capital |
| `tailwindcss` and `@tailwindcss/vite` | 4.3.5 | MIT | Copyright (c) Tailwind Labs, Inc. |
| `astro` | 7.5.2 | MIT | Copyright (c) withastro |
| `@astrojs/react` | 7.1.11 | MIT | Copyright (c) withastro |
| `@astrojs/starlight` | 0.43.4 | MIT | Copyright (c) withastro and Starlight contributors |
| `@astrojs/sitemap` | 3.7.8 | MIT | Copyright (c) withastro |
| `@astrojs/markdown-remark` | 7.4.0 | MIT | Copyright (c) withastro |
| `marked` | 18.4.2 | MIT | Copyright (c) 2011-2026 Christopher Jeffrey and contributors |
| `react` and `react-dom` | 19.3.1 | MIT | Copyright (c) Meta Platforms, Inc. and affiliates |
| `zustand` | 5.1.1 | MIT | Copyright (c) 2019 Paul Henschel |
| `@floating-ui/dom` | 1.8.1 | MIT | Copyright (c) Floating UI contributors |
| `@paper-design/shaders-react` and `@paper-design/shaders` | 0.0.84 | Apache-2.0 | Copyright (c) Paper Design (<https://paper.design>). Used by the vendored beUI shader background on the desktop landing hero. |
| `@tanstack/react-virtual` | 3.15.4 | MIT | Copyright (c) Tanner Linsley |
| `clsx` | 2.1.1 | MIT | Copyright (c) Luke Edwards |
| `tailwind-merge` | 3.7.3 | MIT | Copyright (c) Dany Castillo |
| `class-variance-authority` | 0.7.1 | MIT | Copyright (c) Joe Bell |
| `fflate` | 0.8.4 | MIT | Copyright (c) 2026 Arjun Barrett |
| `lz-string` | 1.5.0 | MIT | Copyright (c) 2013 pieroxy |
| `zod` (used by `@nocturne/core`) | 4.1.12 | MIT | Copyright (c) Colin Dunklau and contributors |

## MIT License text

The following terms apply to beUI, Keyline Icons, Motion, Tailwind CSS, Astro, Starlight, Sitemap, Markdown Remark, marked, React, Zustand, Floating UI, TanStack Virtual, clsx, tailwind-merge, class-variance-authority, fflate, lz-string, zod and the MIT-licensed code in UI SFX.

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

Nocturne embeds Latin subsets of three families in embedded font mode and serves the same WOFF2 files to the landing page and docs. Each family is distributed under the SIL Open Font License 1.1. The full license texts ship beside the subset files in `packages/core/fonts/` as `Fraunces-OFL.txt`, `Inter-OFL.txt` and `JetBrainsMono-OFL.txt`.

| Family | Source | Subset files |
| --- | --- | --- |
| Fraunces | <https://github.com/google/fonts/tree/main/ofl/fraunces> | `fraunces-500-normal.woff2`, `fraunces-500-italic.woff2` |
| Inter | <https://github.com/google/fonts/tree/main/ofl/inter> | `inter-400-normal.woff2` |
| JetBrains Mono | <https://github.com/google/fonts/tree/main/ofl/jetbrainsmono> | `jetbrains-mono-500-normal.woff2` |

The subsets are generated by `scripts/subset-fonts.mjs` using `subset-font` (dev-only tool, not redistributed) and cover basic Latin, common punctuation and the marks used by the starter templates. Other scripts fall back to system fonts. The hand-authored brand SVGs use system serif, sans and monospace font stacks and ship no separate font files.

## Apache License 2.0 text

The following terms apply to `@paper-design/shaders-react` and `@paper-design/shaders`.

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work.

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. Derivative Works
      shall not include works that remain separable from, or merely link
      (or bind by name) to the interfaces of, the Work and Derivative Works.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works, that is intentionally submitted
      to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. "Submitted" means any form of electronic, verbal,
      or written communication sent to the Licensor or its representatives,
      including but not limited to communication on electronic mailing lists,
      source code control systems, and issue tracking systems that are managed
      by, or on behalf of, the Licensor for the purpose of discussing and
      improving the Work, but excluding communication that is conspicuously
      marked or otherwise designated in writing by the copyright owner as
      "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute
          must include a readable copy of the attribution notices
          contained within such NOTICE file, excluding those notices that
          do not pertain to any part of the Derivative Works, in at least
          one of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and do not
          modify the License. You may add Your own attribution notices
          within Derivative Works that You distribute, alongside or as an
          addendum to the NOTICE text from the Work, provided that such
          additional attribution notices cannot be construed as modifying
          the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS
```
