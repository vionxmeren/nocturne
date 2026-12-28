---
title: Editor
description: Tour the Nocturne studio and learn the daily editing flow.
---
The editor is a three-pane studio with a timeline dock. It runs as a client-only React island on the static site, so projects stay in this browser and nothing is uploaded.

## Studio layout

- **Command bar:** one responsive row with the project switcher, View menu and zoom percentage, Dusk and Paper preview pill, undo and redo, replay and loop, command palette, save status, Export and Publish, and More. Fine-pointer desktop uses a compact 48 px bar with 32 px controls. Tablet and phone use a 56 px bar with 44 px touch targets. On phone the bar keeps the project switcher, undo and redo, a save status dot, Publish and More; Export and View live in More.
- **Left panel:** a compact segmented tab bar for Blocks, Layers and Templates. Blocks is a search-first library grouped into Content, Data, Visuals and Layout, with category chips and one-column rows that click or drag to add. Layers keeps a collapsible Cards section with rename, duplicate and delete above a single layer outliner with row visibility and lock buttons, drag reorder and a selection action bar. Templates is a searchable, category-filtered browser with pagination and fixed-height previews. All three panels stay mounted so Cards collapse, group collapse, filters and per-tab scroll positions survive tab switches. On tablet it becomes a drawer; on phone it becomes a bottom sheet with the same Blocks, Layers and Templates tabs inside the Blocks and Layers sheets.
- **Stage:** the live card SVG with drag, resize, rotate, snap guides, marquee selection, inline text editing and zoom controls.
- **Inspector:** a registry-driven sidebar for card settings, single-layer properties and multi-selection. It uses a compact context header, sentence-case collapsible sections, color swatches with a theme-aware picker, reset buttons for optional properties and a pinned footer. On tablet it lives in the right drawer and on phone in the Inspector bottom sheet, without repeating the Inspector title.
- **Timeline dock:** transport, ruler, layer tracks and keyframes. Collapse it from its header or drag its top edge to resize.

## Opening a project

The first visit starts with a ready starter profile. Use the project menu to create a blank project, open the template picker, or open **From starter profile** for the three-step GitHub flow. The project menu also keeps Theme studio, Remix style, Export and Publish entries, backup as `.nocturne.json`, import, language and settings. Keyboard shortcuts now live in the More menu.

Deep links also work:

- `/editor/?starter=octocat` opens the starter dialog with the handle prefilled.
- `/editor/?starter=1` opens the starter dialog without a handle.
- `/editor/?template=hero` opens that template as a new project.
- `/editor/#doc=...` opens a shared project as a new local project.

## Editing basics

### Layers and selection

Click a layer on the stage or in the Layers tab to select it. Shift-click or drag a marquee selects several layers. Each row has hide and lock buttons, and selecting layers reveals an action bar with move, duplicate, group, ungroup, delete and overflow lock and hide actions. Arrow keys nudge by 1 px, and Shift with an arrow key nudges by 10 px. Drag from the Blocks library onto the stage to add a block at the pointer.

### Inspector

The Inspector is the right sidebar. Desktop shows a compact Inspector title; the tablet right drawer and the phone bottom sheet keep their own title and the Inspector suppresses its duplicate title while keeping its context header and accessible name.

- **Context header and footer:** the breadcrumb always shows the project, the card name and the current context: Card, the selected block type or the number of selected layers. A selected layer also shows its block icon and localized type, an editable Layer name field, and Visible and Locked icon toggles. Locking a layer disables property edits and shows a notice, while the header toggles stay available to hide or unlock it. The pinned footer shows `N layers · W × H` in card mode, `Type · layer index / layer count · layer size` for one layer, and `N layers selected · bounds W × H` for multiple layers.
- **Card settings:** with nothing selected, the Canvas section edits the card name, width, height, radius and background color. Playback edits timeline duration in seconds and Loop. Export chooses embedded or system fonts for exported SVGs. Data snapshot shows the account, source, fetched date, repository count and contribution day count. Preview theme stays in the command bar and is not duplicated in the Inspector.
- **Layer sections:** Layout holds X, Y, width, height, rotation in degrees, Z order and opacity. Blocks then group their own fields by meaning: Text has Content, Typography and Appearance; Avatar has Photo and Frame; Shape, Avatar mode and Group variant hide fields that do not apply to the current choice, and a plain group only sets bounds. Every enum option is localized and short option sets use segmented controls; the icon block uses a grid picker with the ten allowlisted icons.
- **Number, color and reset controls:** number fields have no native spinners. They accept typed values with unit suffixes, Arrow Up and Arrow Down (Shift for ten steps), and horizontal pointer drag scrubbing on the field label. Color fields show a swatch resolved under the active preview theme, a token select for the theme palette and CSS colors, the vendored color picker for custom hex values, and a reset button when the optional property is set. Reset clears the property so the renderer default applies again.
- **Sections and badges:** sections collapse from their headers and remember their open state in local storage for card and layer scopes, so the choice survives selection changes, drawer or sheet remounts and page reloads. Collapsed headers show a badge when they hold bound properties or motion.
- **Data binding:** the Data binding section lists every bindable property, including bind-only properties such as chart data, contribution days, languages and the numeric stats panel values. Each row has a path input with shared suggestions, a Bound or Not bound badge and an Unbind button when bound. Bound fields in Content and Style show the bound path instead of an empty input, and the binding hint only appears while a binding exists.
- **Motion:** the Motion section adds or removes a spatial path. The editor shows an SVG preview, compact point rows with Time in seconds, X, Y and easing, and Add point and Remove point actions. Point text edits commit on blur or Enter and coalesce in history so editing a time does not swap rows mid-keystroke. Track chips use localized property names and key counts.
- **Multi-selection:** W, H and Rotation show Mixed when selected layers disagree, and Opacity shows a mixed label on the slider. Editing a mixed value applies it to every selected layer. Visible and Locked switches show an indeterminate state for mixed values. Align and distribute actions stay on one row, with horizontal scrolling on touch widths, and Duplicate and Delete remain in the section.
- **Responsive sizing:** desktop uses 32 px controls and the coarse-pointer tablet and phone tiers use 44 px minimum targets for inputs, selects, segmented controls, switches, swatches and section triggers. The panel fits a 320 px phone sheet without horizontal overflow.
- **Sparkline values:** the Values field edits a local draft so commas and spaces can be typed freely. The numeric array is parsed and committed on blur or Enter and invalid tokens show an inline message.

### Inline text

Double-click a text-bearing layer to edit its main text on the canvas. Press Escape or click outside to finish. The inspector keeps the same field available for longer edits.

### Cards and projects

A project holds an ordered set of cards that share one theme, GitHub snapshot and asset map. The Layers tab starts with a collapsible **Cards** section above the layer outliner. Its header shows the card count and an add card button. Click a row to switch cards, drag its handle to reorder, or focus a row and press Alt with Arrow Up or Down. The active row scrolls into view when you switch cards from the command palette, template or add card. The footer under the card list renames, duplicates and deletes the active card. The Layers header has a collapse or expand all groups button. Cards remain reachable in the tablet drawer and the phone Layers sheet, and the phone Blocks and Layers sheets carry the Blocks, Layers and Templates tabs.

## Command bar menus

- **View menu:** Left panel, Right panel, Focus mode, Fit to screen, Zoom to selection and Reset panels. On phone the same items sit in the View section of More.
- **Focus mode:** hides the left and right panels and the timeline, and hides the bottom dock on phone. Exit with the floating **Exit focus mode** button, `F`, or `Escape`, and the previous panel and timeline state returns.
- **Zoom:** the percentage button opens a popover with minus and plus buttons, a slider, 50, 100, 200 and 400 percent presets, Fit and Zoom to selection.
- **Theme preview:** the Dusk and Paper segmented pill switches the preview. It shows labels at wide desktop widths, icons only when tighter, and lives in More on tablet and phone.
- **Save status:** a colored dot and label before Export and Publish, announced through a live region. On phone it is a dot with an accessible label. Hovering shows the snapshot details.
- **More menu:** Interface sound, Keyboard shortcuts and every control the current width moved out of the bar. Tablet adds the theme radios, Replay, Loop and Command palette. Phone adds Export, the View items, the theme radios, Replay, Loop and Command palette.

## Export, share and publish

The **Export** button in the command bar (inside More on phone) opens the Cards, Project and Share tabs for SVG, PNG, README snippet, bundle and share-link downloads. The **Publish** button opens the GitHub publish dialog. Both are described in [Publish and share](publish/).

## Playback and static preview

Play, pause and stop from the timeline dock, and use Replay and Loop from the command bar or the dock. The Loop toggle mirrors the active card's timeline loop switch. Scrubbing the ruler moves the same compiled CSS animations and count-up frames that the exported SVG uses. Turn on **Static** to freeze the final layout. When the system asks for reduced motion, the editor pauses on the final frame and exported SVG files skip animation through a media query.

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
| Fit stage | Shift + 1 |
| Zoom | Ctrl or Cmd + plus and minus |
| Shortcut sheet | ? |

Single letter shortcuts are ignored while you type in a text field, while a menu or dialog is open, and while the command palette or a drag gesture is active.

## Community gallery

The landing page gallery loads curated community templates from `gallery/templates.json`. Each entry lists a slug, title, description, author, author URL, license, category and either a built-in template id or a self-contained card document. Select **Open in editor** to open a fresh local project from the entry.

To submit a template, open a pull request that adds one entry to `gallery/templates.json` and use the gallery submission pull request checklist. Run `npm run gallery:check` locally. Entries must have unique slugs, valid metadata, an accepted license and no embedded personal images, scripts or external references. The repository owner reviews each submission before merging and may remove entries that break these rules. There are no accounts, voting or live uploads.

## Related guides

- [Blocks](blocks/)
- [Themes and typography](themes/)
- [Data and GitHub](data/)
