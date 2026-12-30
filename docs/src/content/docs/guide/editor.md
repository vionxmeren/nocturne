---
title: Editor
description: Tour the Nocturne studio and learn the daily editing flow.
---
The editor is a three-pane studio with a timeline dock. It runs as a client-only React island on the static site, so projects stay in this browser and nothing is uploaded.

## Studio layout

- **Command bar:** one responsive row with the project switcher, View menu, Dusk and Paper preview pill, undo and redo, replay and loop, command palette, save status, Export and Publish, and More. Fine-pointer desktop uses a compact 48 px bar with 32 px controls. Tablet and phone use a 56 px bar with 44 px touch targets. On phone the bar keeps the project switcher, undo and redo, a save status dot, Publish and More; Export and View live in More.
- **Left panel:** a compact segmented tab bar for Blocks, Layers and Templates. Blocks is a search-first library grouped into Content, Data, Visuals and Layout, with category chips and one-column rows that click or drag to add. Layers keeps a collapsible Cards section with rename, duplicate and delete above a single layer outliner with row visibility and lock buttons, drag reorder and a selection action bar. Each Cards row shows a compact live preview of that card in the current preview theme. Templates is a searchable, category-filtered browser with pagination and fixed-ratio framed previews shared with the template picker. All three panels stay mounted so Cards collapse, group collapse, filters and per-tab scroll positions survive tab switches. On tablet it becomes a drawer; on phone it becomes a bottom sheet with the same Blocks, Layers and Templates tabs inside the Blocks and Layers sheets.
- **Stage:** the live card SVG on a dotted Dusk workspace with a hairline frame ring and stronger shadow that separate Dusk and Paper previews. The top-left Canvas tools rail holds Select (V) and Hand (H, hold Space or drag with two fingers) with 44 px targets on coarse pointers. The bottom-left Zoom controls HUD is the only zoom interface: Zoom out, a percentage readout that resets zoom to 100 percent (Ctrl or Cmd + 0), Zoom in, Fit card to stage (Shift + 1) and Zoom to selection, with tooltips that open upward. Hovering a layer shows a subtle outline and move cursor. A one-time Two-finger drag or hold Space to pan hint appears for fine pointers only and dismisses after a few seconds or on first pan or tool use. The stage supports drag, resize, rotate, snap guides, marquee selection, two-finger trackpad and touch drag panning in both axes (Shift with the wheel pans horizontally), pinch zoom, Ctrl or Cmd with the wheel to zoom around the pointer and inline text editing. Two-finger drags never select layers or start a marquee. The card keeps its visual center when the stage is resized.
- **Inspector:** a registry-driven sidebar for card settings, single-layer properties and multi-selection. It uses a compact context header, sentence-case collapsible sections, color swatches with a theme-aware picker, reset buttons for optional properties and a pinned footer. On tablet it lives in the right drawer and on phone in the Inspector bottom sheet, without repeating the Inspector title.
- **Timeline dock:** a quiet two-zone header with transport, a time pill, Loop and, on wide desktop, Duration, Speed, Motion presets and zoom, plus a Collapse control pinned at the far right. The time pill, or the compact settings button on narrow and touch layouts, opens Timeline settings with Static preview, Snap and the controls that do not fit inline. Tracks use a sticky left column with group hierarchy, a Selected only filter, expand or collapse all, high-contrast primary key diamonds on the summary lane, existing property rows plus Opacity, and an Add property menu. Click a lane to add a keyframe, drag on empty lane space to marquee select, drag keys to retime with a live time tooltip (hold Alt to disable snapping), and use the contextual key editor for time, value, easing and a Curve popover; right-click keys, lanes or property rows for duplicate, delete, easing and remove track actions. Collapse it from its header, drag its top edge or focus the separator and use the arrow keys, Home or End, or double-click to reset the height.

## Opening a project

The first visit starts with a ready starter profile. Use the project menu to create a blank project, open the template picker, or open **From starter profile** for the three-step GitHub flow. The project menu also keeps Theme studio, Remix style, Export and Publish entries, backup as `.nocturne.json`, import, language and settings. Keyboard shortcuts now live in the More menu.

Deep links also work:

- `/editor/?starter=octocat` opens the starter dialog with the handle prefilled.
- `/editor/?starter=1` opens the starter dialog without a handle.
- `/editor/?template=hero` opens that template as a new project.
- `/editor/#doc=...` opens a shared project as a new local project.

## Editing basics

### Layers and selection

Click a layer on the stage or in the Layers tab to select it. Shift-click or drag a marquee selects several layers. Hovering outlines the topmost layer a click will select. Each row has hide and lock buttons, and selecting layers reveals an action bar with edit text, duplicate, group, ungroup, lock, delete and an Arrange menu. On wide desktop the reorder, align and distribute actions stay as direct buttons; on narrow stages and coarse pointers they move into the labelled Arrange menu with Align and Distribute submenus, so the bar stays inside the stage without horizontal scrolling. The toolbar flips below the selection near the top edge and clamps inside the stage. Resize and rotate handles are pointer targets with localized names; the Inspector mirrors exact values, and bounds are announced once a gesture ends. Arrow keys nudge by 1 px, and Shift with an arrow key nudges by 10 px. Drag from the Blocks library onto the stage to add a block at the pointer. A blank card shows an Add your first block button that opens the Blocks library on desktop, tablet and phone.

### Inspector

The Inspector is the right sidebar. Desktop shows a compact Inspector title; the tablet right drawer and the phone bottom sheet keep their own title and the Inspector suppresses its duplicate title while keeping its context header and accessible name.

- **Context header and footer:** the breadcrumb always shows the project, the card name and the current context: Card, the selected block type or the number of selected layers. A selected layer also shows its block icon and localized type, an editable Layer name field, and Visible and Locked icon toggles. Locking a layer disables property edits and shows a notice, while the header toggles stay available to hide or unlock it. The pinned footer shows `N layers · W × H` in card mode, `Type · layer index / layer count · layer size` for one layer, and `N layers selected · bounds W × H` for multiple layers.
- **Card settings:** with nothing selected, the Canvas section edits the card name, width, height, radius, background color, background pattern and pattern intensity. Background pattern offers None plus Dot grid, Grain, Staff, Grid, Diagonal, Crosshatch and Waves with visual swatches; when a pattern is active, Pattern intensity sets its opacity from 5% to 100% and resets to the pattern default. The Badges section lists every badge layer on the card. Select a badge row to edit that layer in the Inspector, use its trash button to remove the badge, or choose Add badge to create a badge layer at the bottom-left of the card and open it for editing. Adding and removing badges are single undo steps. Playback edits timeline duration in seconds and Loop. Export chooses embedded or system fonts for exported SVGs. Data snapshot shows the account, source, fetched date, repository count and contribution day count. Preview theme stays in the command bar and is not duplicated in the Inspector.
- **Layer sections:** Layout holds X, Y, width, height, rotation in degrees, Z order and opacity. Blocks then group their own fields by meaning: Text has Content, Typography and Appearance; Avatar has Photo and Frame; Shape, Avatar mode and Group variant hide fields that do not apply to the current choice, and a plain group only sets bounds. Every enum option is localized and short option sets use segmented controls; the icon block uses a grid picker with the ten allowlisted icons.
- **Number, color and reset controls:** number fields have no native spinners. They accept typed values with unit suffixes, Arrow Up and Arrow Down (Shift for ten steps), and horizontal pointer drag scrubbing on the field label. Color fields show a swatch resolved under the active preview theme, a token select for the theme palette and CSS colors, the vendored color picker for custom hex values, and a reset button when the optional property is set. Reset clears the property so the renderer default applies again.
- **Sections and badges:** sections collapse from their headers and remember their open state in local storage for card and layer scopes, so the choice survives selection changes, drawer or sheet remounts and page reloads. Collapsed headers show a badge when they hold bound properties or motion.
- **Data binding:** the Data binding section lists every bindable property, including bind-only properties such as chart data, contribution days, languages and the numeric stats panel values. Each row has a path input with shared suggestions, a Bound or Not bound badge and an Unbind button when bound. Bound fields in Content and Style show the bound path instead of an empty input, and the binding hint only appears while a binding exists.
- **Motion:** the Motion section adds or removes a spatial path. The editor shows an SVG preview, compact point rows with Time in seconds, X, Y and easing, and Add point and Remove point actions. Point text edits commit on blur or Enter and coalesce in history so editing a time does not swap rows mid-keystroke. Track chips use localized property names and key counts.
- **Multi-selection:** W, H and Rotation show Mixed when selected layers disagree, and Opacity shows a mixed label on the slider. Editing a mixed value applies it to every selected layer. Visible and Locked switches show an indeterminate state for mixed values. Align and distribute actions stay on one row, with horizontal scrolling on touch widths, and Duplicate and Delete remain in the section.
- **Responsive sizing:** desktop uses 32 px controls and the coarse-pointer tablet and phone tiers use 44 px minimum targets for inputs, selects, segmented controls, switches, swatches and section triggers. The panel fits a 320 px phone sheet without horizontal overflow.
- **Sparkline values:** the Values field edits a local draft so commas and spaces can be typed freely. The numeric array is parsed and committed on blur or Enter and invalid tokens show an inline message.

### Inline text

Double-click a text-bearing layer, including a text layer inside a group, to edit its main text on the canvas. The editor is drawn in screen space with fixed 15 px type, a 52 px minimum height and a 160 px minimum width, clamped inside the stage, so it stays readable at low zoom. Press Escape or Ctrl or Cmd + Enter to finish, or click outside to commit. The inspector keeps the same field available for longer edits.

### Cards and projects

A project holds an ordered set of cards that share one theme, GitHub snapshot and asset map. The Layers tab starts with a collapsible **Cards** section above the layer outliner. Its header shows the card count and an add card button. Each row shows the zero-padded index, the card name and a compact live preview framed with the same hairline ring and shadow as other previews, following the Dusk or Paper preview theme. Click a row to switch cards, drag its handle to reorder, or focus a row and press Alt with Arrow Up or Down. The active row scrolls into view when you switch cards from the command palette, template or add card. The footer under the card list renames, duplicates and deletes the active card. The Layers header has a collapse or expand all groups button. Cards remain reachable in the tablet drawer and the phone Layers sheet, and the phone Blocks and Layers sheets carry the Blocks, Layers and Templates tabs.

## Command bar menus

- **View menu:** Left panel, Right panel, Focus mode, Fit to screen, Zoom to selection and Reset panels. On phone the same items sit in the View section of More.
- **Focus mode:** hides the left and right panels and the timeline, and hides the bottom dock on phone. Exit with the floating **Exit focus mode** button, `F`, or `Escape`, and the previous panel and timeline state returns. On desktop and tablet the button floats at the bottom center; on phone it sits under the top bar in the free space right of the tool rail, so it never covers the rail or the zoom HUD.
- **Zoom:** zoom lives on the stage, not in the command bar. The bottom-left Zoom controls HUD is the only zoom interface: Zoom out, a percentage readout that resets zoom to 100 percent, Zoom in, Fit card to stage and Zoom to selection. The View menu keeps Fit and Zoom to selection, and Ctrl or Cmd + plus or minus, Ctrl or Cmd + 0 and Shift + 1 work from the keyboard. Wheel and two-finger trackpad scrolling pan directly in both axes, two-finger touch drags pan without selecting layers, Shift with the wheel pans horizontally, and Ctrl or Cmd with the wheel or a pinch zooms around the pointer. Overlays and form fields keep their native scrolling.
- **Theme preview:** the Dusk and Paper segmented pill switches the preview. It shows labels at wide desktop widths, icons only when tighter, and lives in More on tablet and phone.
- **Save status:** a colored dot and label before Export and Publish, announced through a live region. On phone it is a dot with an accessible label. Hovering shows the snapshot details.
- **More menu:** Interface sound, Keyboard shortcuts and every control the current width moved out of the bar. Tablet adds the theme radios, Replay, Loop and Command palette. Phone adds Export, the View items, the theme radios, Replay, Loop and Command palette.

## Export, share and publish

The **Export** button in the command bar (inside More on phone) opens the Cards, Project and Share tabs for SVG, PNG, README snippet, bundle and share-link downloads. The **Publish** button opens the GitHub publish dialog. Both are described in [Publish and share](publish/).

## Playback and static preview

Play, pause and stop from the timeline header, and use Replay and Loop from the command bar or the dock header. Loop is saved with the card; Static preview is a temporary hold on the final frame and lives in Timeline settings together with Snap. Duration and Speed sit inline on wide desktop and in Timeline settings on compact and touch layouts. The ruler steps with Left and Right Arrow (0.05 s, Shift for 0.25 s), Page Up and Page Down (0.5 s), comma and period, Home and End, and shows a time bubble while scrubbing. Snapping targets the 0.05 s grid, the playhead and other keys; hold Alt while dragging a key to move freely. Linear keys are hollow diamonds and eased keys are filled, and a live time tooltip follows the pointer while dragging. On phone, Timeline opens as a bottom sheet with a compact header of at most two rows, a narrow track column, 44 px touch targets and a wrapping key editor. Scrubbing and playback move the same compiled CSS animations and count-up frames that the exported SVG uses. Turn on **Static** to freeze the final layout. When the system asks for reduced motion, the editor pauses on the final frame and exported SVG files skip animation through a media query.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Command palette | Ctrl or Cmd + K |
| Undo and redo | Ctrl or Cmd + Z, Shift + Z |
| Replay card | R |
| Toggle card loop | L |
| Switch Dusk or Paper preview | T |
| Toggle focus mode | F |
| Toggle left panel | Ctrl or Cmd + B |
| Toggle right panel | Ctrl or Cmd + Alt + B |
| Open export dialog | Ctrl or Cmd + Shift + E |
| Open publish dialog | Ctrl or Cmd + Shift + P |
| Duplicate layers | Ctrl or Cmd + D |
| Copy, paste, select all | Ctrl or Cmd + C, V, A |
| Reorder layers | Ctrl or Cmd + ] and [ |
| Scrub playhead 0.05 s (ruler focused) | Left or Right Arrow |
| Scrub playhead 0.25 s (ruler focused) | Shift + Left or Right Arrow |
| Scrub playhead 0.5 s (ruler focused) | Page Up or Page Down |
| Step playhead comma and period (ruler focused) | , or . |
| Select all keyframes (timeline focused) | Ctrl or Cmd + A |
| Nudge selected keyframes (timeline focused) | Left or Right Arrow, Shift for 0.25 s |
| Disable snapping while dragging | Hold Alt |
| Resize timeline (separator focused) | Up or Down Arrow, Home, End |
| Select tool | V |
| Hand tool | H |
| Fit stage | Shift + 1 |
| Reset zoom to 100% | Ctrl or Cmd + 0 |
| Zoom | Ctrl or Cmd + plus and minus |
| Pan stage | Two-finger drag, hold Space and drag, scroll with the wheel or trackpad, or use the Hand tool or middle mouse button |
| Shortcut sheet | ? |

Single letter shortcuts are ignored while you type in a text field, while a menu or dialog is open, and while the command palette or a drag gesture is active.

## Community gallery

The landing page gallery loads curated community templates from `gallery/templates.json`. Each entry lists a slug, title, description, author, author URL, license, category and either a built-in template id or a self-contained card document. Select **Open in editor** to open a fresh local project from the entry.

To submit a template, open a pull request that adds one entry to `gallery/templates.json` and use the gallery submission pull request checklist. Run `npm run gallery:check` locally. Entries must have unique slugs, valid metadata, an accepted license and no embedded personal images, scripts or external references. The repository owner reviews each submission before merging and may remove entries that break these rules. There are no accounts, voting or live uploads.

## Related guides

- [Blocks](blocks/)
- [Themes and typography](themes/)
- [Data and GitHub](data/)
