---
title: Blocks
description: The twenty-one card blocks, their bindings and how layers compose a card.
---
Every card is a stack of layers. Each layer has one block type, a rectangle on the 880 px README grid, optional data bindings and optional motion tracks.

## Block catalog

| Block | What it renders | Typical bindings |
| --- | --- | --- |
| `identity` | Eyebrow with live dot, serif name, bio, handle and website | `github.user.name`, `github.user.bio` |
| `text` | Heading, body or mono text with wrapping | Any text field |
| `avatar` | Photo frame or ASCII portrait | Avatar asset |
| `stat` | Single big number with optional count-up | `github.contributions.currentStreak` |
| `tile` | Poster-style metric tile with optional index, serif label, large value, hairline and blurb | Any metric |
| `panel` | Surface panel with eyebrow, title and caption | Any text |
| `bar-chart` | Monthly contribution bars | `github.contributions.monthly` |
| `heatmap` | Contribution heatmap with tooltips and an optional legend | `github.contributions.days` |
| `repo-card` | Repository card with language, stars and forks | `github.repos.0.name` |
| `language-bar` | Flat segmented language bar with serif title and percent-first legend colored by repository language | `github.languages` |
| `stats-panel` | Magazine infographic with a dominant total and hairline stat columns | `github.totals` |
| `section-title` | Bold typographic divider with index, hairline rule, subtitle and accent baseline | Text fields |
| `badge` | Small mono pill that truncates long labels to its width | Text fields |
| `group` | Container that groups child layers with inherited transforms and optional frame or panel | Text fields |
| `shape` | Rectangle, ellipse, line or arrow with fill and stroke | Style fields |
| `icon` | One allowlisted Keyline icon with an accessible label | Text fields |
| `quote` | Wrapped italic quotation with a decorative mark, author and source | Text fields |
| `sparkline` | Numeric series as a line with a soft area fill and end dot | `values` |
| `progress` | Label, value, maximum and suffix with a rounded fill bar | `value`, `max`, `label` |
| `divider` | Rule with optional centered label | Text fields |
| `lines` | Seeded texture lines and patterns for editorial depth (staff, dot grid, grain, grid, diagonal, crosshatch, waves) | None |

## Extra blocks

- `group`: container with `plain`, `frame` or `panel` style, an optional label, color and radius. Child layers reference the group with `parentId`; moving, rotating or resizing the group transforms its children. Groups can be nested up to eight levels. Use Group selection and Ungroup in the selection toolbar, or drag layers into and out of a group in the Layers tab. Double-clicking a text layer inside a group edits that text directly on the stage.
- `shape`: rectangle, ellipse, line or arrow with fill, stroke, stroke width and corner radius. Turn off `filled` for an outline shape.
- `icon`: one allowlisted Keyline icon (`star`, `heart`, `code`, `globe`, `mail`, `link`, `terminal`, `sparkles`, `briefcase` or `layers`) with color, stroke width and an accessible label. The icon list stays small to protect card size.
- `quote`: wrapped italic quotation with a decorative mark, author and source. The quote scales its line count to the layer height.
- `sparkline`: numeric series drawn as a line and soft area fill with an end dot. Edit Values as comma or space separated numbers in the inspector; the draft commits on blur or Enter. Bind `values` to a numeric array, or to an array of objects with a numeric `total` or `value` such as `github.contributions.monthly`, for live data.
- `progress`: label, value, maximum and suffix with a rounded track and animated fill. Values clamp between 0 and the maximum; bind `value` to `github.contributions.activeDays` for live data.
- `identity`: set Name layout to Stacked to place the surname on a second line, and Name size to scale the display name; the renderer shrinks long names to fit the layer width. The `onAccent` color role returns a WCAG AA ink for the active accent fill in Dusk, Paper and custom themes, which keeps art and labels placed on accent fields readable.
- `tile`: the poster layout shows an optional index, serif label, oversized serif value, hairline rule and one or two lines of blurb. Solid tiles pick a contrast-safe ink for their fill and stay flat with no outer border; small tiles switch to a compact layout with a mono label.
- `bar-chart`: bars sit on a hairline baseline with three quiet gridlines and no background track. The peak bar uses the highlight color; dense charts label only the peak value, while wide charts with few bars label every value and month.
- `repo-card`: flat catalog card with a square panel, accent header rule, serif repository name, two-line description and a hairline footer that puts the language on the left and forks and stars on the right. An optional updated date sits above the name at the top right.
- `section-title`: bold divider with a running head (index, hairline rule and right-aligned subtitle) above a large serif title with an italic accent word, closed by a 2 px accent rule that frames the cards below. Long titles shrink to fit the layer width.
- `stats-panel`: flat magazine infographic with a small eyebrow, one dominant serif total with an italic title beneath it, and three hairline-separated columns for current streak, active days and best day. It scales down for smaller layers and draws an optional flat monthly strip when the layer is at least 236 px tall. The progress bar uses a thin 7 px track.
- `heatmap`: month labels and the Less/More legend never share a row. When both are shown, the legend moves to its own row under the month labels. The calendar is laid out as a printed plate with square cells, a centered grid, a header rule, a minimal weekday axis and a hairline baseline; cells enter week by week.
- `language-bar`: flat bar segments separated by small gaps sit on a hairline rule with ticks at segment boundaries. The legend puts a large serif percentage above each language name and swatch, aligned under each segment start when every segment is wide enough, otherwise in an even grid.
- `lines` and canvas patterns: lines layers and card canvases share seven deterministic patterns: `staff`, `dot-grid`, `grain`, `grid`, `diagonal`, `crosshatch` and `waves`. A lines layer draws the chosen pattern inside its own bounds. A card canvas can set `canvas.pattern` and an optional `canvas.patternOpacity` from 0.05 to 1 to draw a subtle pattern behind every layer inside the frame clip, with per-pattern defaults for opacity. Pattern colors resolve from theme tokens (`rule` for staff and `dot` for the other patterns), so they follow Dusk, Paper and custom themes.

## Layers and geometry

Select a layer to edit X, Y, width, height, rotation with degrees, Z order and opacity in the Inspector Layout section. Number fields show unit suffixes, accept Arrow keys and drag scrubbing on the label, and optional properties have a reset button that returns them to the renderer default. The layer context header carries the block type, Layer name, Visible and Locked toggles. Locking a layer disables the property controls until it is unlocked from the header. Use the eye and lock buttons on each row in the Layers tab, or the selection action bar and its More menu, to hide or lock layers. Hovering a layer on the stage outlines the layer that a click will select. On narrow stages and coarse pointers, reorder, align and distribute actions live in the selection toolbar's Arrange menu, while wide desktop shows them as direct buttons. Resize and rotate handles are pointer targets with localized names, and the Inspector remains the keyboard path for exact geometry. Hidden layers stay in the document but are skipped when the card renders. Locked layers cannot be moved on the stage. When several layers are selected, Width, Height and Rotation show Mixed until edited and then apply to every selected layer, while Visible and Locked switches show an indeterminate state for mixed values. The Inspector footer reports the real layer index and layer size.

Canvas templates use an 880 px width so cards align with a GitHub README body. Hero, editorial, and ASCII portrait cards are 880 x 432, activity is 880 x 352, stats panel is 880 x 340, heatmap is 880 x 232, language mix is 880 x 168, blank is 880 x 300, and section titles are 880 x 64. Tiles are 293.33 x 222 and repository cards are 293.33 x 168. Tiles and cards use 12 px gutters, so three 293.33 px tiles or two wider tiles line up cleanly.

Editor card previews use the same core renderer as the stage. The Cards rows, the Templates panel and the template picker share one framed preview treatment with a hairline ring, soft shadow and fixed 880 by 432 preview frame, and every preview follows the current Dusk or Paper preview theme. The stage frame radius follows each card radius. Two-finger drag, wheel or trackpad scroll, or hold Space and drag to pan the stage without selecting layers.

## Data bindings

Each block can bind a prop to a path inside the GitHub snapshot, for example `github.repos.0.stars` or `github.user.location`. Literal values remain as fallbacks and are replaced when the snapshot is present. The Inspector Data binding section lists every bindable property, including bind-only data such as chart data, heatmap days, languages and the stats panel values. Each row shows a Bound or Not bound badge, a path input with shared suggestions and an Unbind button when bound. Bound fields in Content and Style show the bound path and cannot be edited until unbound. Unbind a field from the inspector to keep its literal value forever.

## Motion tracks

Any layer can carry tracks for opacity, x, y, scale, rotate, fill and countUp. New layers start static. Expand a layer in the timeline to see its existing tracks plus Opacity; use Add property to start any other track at the playhead. Add keyframes by clicking a track lane, with the per-property key button at the playhead, or from the presets menu for editable starting points. Drag keys to retime with snapping to the 0.05 s grid, the playhead and other keys (hold Alt to move freely), Shift-click or drag a marquee on empty lane space to select several, and right-click keys, lanes or rows to duplicate, delete, change easing or remove a track. Use the contextual key editor to type exact time and value, choose an easing preset, or open the Curve popover for the four cubic-bezier fields.

A layer can also have a spatial motion path from the Motion section of the inspector. A path has two to sixty time-stamped points with x and y offsets plus per-point easing. The Motion section shows an SVG path preview and compact point rows for time in seconds, X, Y and easing, with Add point and Remove point actions. Point text edits commit on blur or Enter and coalesce in history so changing a time does not swap rows while typing. The timeline duration never drops below the last path point. Exports compile the path to sampled translate keyframes so playback matches the editor in Chromium, Firefox and WebKit, and static twins sit at the final path point.

Ambient effects loop on their own even when the card timeline loop is off: the solid tile sheen, the identity live dot and display-name sheen, and drifting staff lines. The `ring` and `marquee` presets mark their tracks with `loop: true`, an optional boolean on any motion track, so those tracks keep repeating while one-shot presets such as `rise`, `fade`, `grow`, `pop`, `tilein`, `slidein`, `arrowin`, `roll` and `sheen` stay single unless the card timeline loop is on.

## Related guides

- [Editor](editor/)
- [Themes and typography](themes/)
- [Data and GitHub](data/)
