---
title: Editor
description: Tour the Nocturne studio and learn the daily editing flow.
---
The editor is a three-pane studio with a timeline dock. It runs as a client-only React island on the static site, so projects stay in this browser and nothing is uploaded.

## Studio layout

- **Top bar:** project menu, card chips, undo and redo, replay, Dusk and Paper preview, zoom, save status, sound, command palette, export and publish.
- **Left panel:** Blocks, Layers and Templates. On tablet it becomes a drawer; on phone a bottom sheet.
- **Stage:** the live card SVG with drag, resize, rotate, snap guides, marquee selection, inline text editing and zoom controls.
- **Inspector:** layout, content, style, data binding and card settings for the selected layer or card.
- **Timeline dock:** transport, ruler, layer tracks and keyframes. Collapse it from its header or drag its top edge to resize.

## Opening a project

The first visit starts with a ready starter profile. Use the project menu to create a blank project, open the template picker, or open **From starter profile** for the three-step GitHub flow.

Deep links also work:

- `/editor/?starter=octocat` opens the starter dialog with the handle prefilled.
- `/editor/?starter=1` opens the starter dialog without a handle.
- `/editor/?template=hero` opens that template as a new project.
- `/editor/#doc=...` opens a shared project as a new local project.

## Editing basics

### Layers and selection

Click a layer on the stage or in the Layers tab to select it. Shift-click or drag a marquee selects several layers. Arrow keys nudge by 1 px, and Shift with an arrow key nudges by 10 px. Drag from the Blocks library onto the stage to add a block at the pointer.

### Inline text

Double-click a text-bearing layer to edit its main text on the canvas. Press Escape or click outside to finish. The inspector keeps the same field available for longer edits.

### Cards and projects

A project holds an ordered set of cards that share one theme, GitHub snapshot and asset map. Use the top-bar chips or the filmstrip to switch cards, and the Layers tab to reorder, duplicate or delete them.

## Export, share and publish

The top-bar **Export** button opens the Cards, Project and Share tabs for SVG, PNG, README snippet, bundle and share-link downloads. The **Publish** button opens the GitHub publish dialog. Both are described in [Publish and share](publish/).

## Playback and static preview

Play, pause, stop and replay from the top bar or the timeline dock. Scrubbing the ruler moves the same compiled CSS animations and count-up frames that the exported SVG uses. Turn on **Static** to freeze the final layout. When the system asks for reduced motion, the editor pauses on the final frame and exported SVG files skip animation through a media query.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Command palette | Ctrl or Cmd + K |
| Undo and redo | Ctrl or Cmd + Z, Shift + Z |
| Duplicate layers | Ctrl or Cmd + D |
| Copy, paste, select all | Ctrl or Cmd + C, V, A |
| Reorder layers | Ctrl or Cmd + ] and [ |
| Fit stage | Shift + 1 |
| Zoom | Ctrl or Cmd + plus and minus |
| Shortcut sheet | ? |

## Community gallery

The landing page gallery loads curated community templates from `gallery/templates.json`. Each entry lists a slug, title, description, author, author URL, license, category and either a built-in template id or a self-contained card document. Select **Open in editor** to open a fresh local project from the entry.

To submit a template, open a pull request that adds one entry to `gallery/templates.json` and use the gallery submission pull request checklist. Run `npm run gallery:check` locally. Entries must have unique slugs, valid metadata, an accepted license and no embedded personal images, scripts or external references. The repository owner reviews each submission before merging and may remove entries that break these rules. There are no accounts, voting or live uploads.

## Related guides

- [Blocks](blocks/)
- [Themes and typography](themes/)
- [Data and GitHub](data/)
