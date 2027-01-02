# beUI vendoring manifest

Source: [beUI](https://beui.dev) free components, MIT. Files were copied from the registry detail JSON at `https://beui.dev/r/<slug>` on 2026-12-24. Versions below are each registry entry's `updated_at` date. No beUI Pro or paid component is used.

## Local adaptations

1. Registry paths under `components/motion/` are flattened into `web/src/components/beui/`; registry `lib/` helpers live in `web/src/components/beui/lib/`. Imports are rewritten from `@/lib/` and `@/components/motion/` to `@/components/beui/`.
2. Every `lucide-react` import is swapped to `@keyline-icons/react/shadcn` (Keyline's shadcn-compatible entry point). The `LucideIcon` type is replaced with `IconComponent` from `web/src/lib/icons.ts`; the breadcrumb `Ellipsis` icon maps to Keyline's `MoreHorizontal`. The color picker's `Pipette` icon is not exported from that entry point, so `color-picker.tsx` imports `Pipette` from the base `@keyline-icons/react` package instead.
3. Unused transitive copies of `button/index.tsx`, `button/magnetic.tsx`, `button/metallic.tsx` and `magnetic.tsx` were dropped. The metallic button variant is out of scope for Nocturne.
4. beUI's own sound props keep their `false` defaults, and `<SoundProvider enabled={false}>` (`web/src/components/ui/sound.tsx`, used in `web/src/editor/EditorApp.tsx`) mutes every beUI internal sound. Audible cues go through `web/src/lib/sound.ts` (uisfx, Studio pack, off by default).
5. App code imports vendored components only through `web/src/components/ui/*`. Shared helpers `useFocusTrap` and `useScrollLock` are re-exported from `web/src/components/ui/focus.ts`; `LocaleProvider` is wired in `web/src/i18n/provider.tsx` with the `beui` catalog namespace.
6. All components render inside the `client:only="react"` editor island and under `<MotionConfig reducedMotion="user">` and `<TooltipProvider>`.
7. A per-file attribution header was prepended: `// Vendored from beUI (...), MIT. Source slug: ...`.
8. `scroll-progress.tsx` skips beUI's Lenis smooth-scroll provider and reads window scroll with a native listener, matching the locked decision against scroll hijacking.
9. `shader-background.tsx` keeps only the `mesh-gradient` and `grain-gradient` variants used by the landing hero, so the other paper-design shaders are not bundled.
10. Landing motion files keep their built-in `useReducedMotion` paths. `wave-reveal.tsx` is used with `distortion={0}` on the landing gallery so the SVG displacement filter is never applied to animated previews.
11. The unused `alert` component, its `ui/alert.tsx` wrapper, its `beui.alert` catalog key and its UI kit test case were dropped after B8. No runtime code imported it.
12. `wave-reveal.tsx` takes optional `clipSelector` and `sourcePoint` props. `clipSelector` clips the reveal layer and wave effect to the matching screen elements and turns off the screen pull, so the landing gallery wave stays inside its preview cards. `sourcePoint` starts the wave from pointer client coordinates, with `sourceRef` as the keyboard or control-box fallback.
13. `animated-sidebar.tsx` takes an optional `keyboardShortcut` prop (default `true`). Its built-in Ctrl/Cmd+B listener now skips alt or shift chords, already handled events and text fields. The editor passes `keyboardShortcut={false}` because `web/src/editor/useEditorShortcuts.ts` owns Ctrl/Cmd+B and Ctrl/Cmd+Alt+B for desktop, tablet and phone and respects modals, menus and gestures.
14. The left panel refactor dropped the unused `morphing-tabs.tsx` and `file-tree.tsx` components, their `ui/` wrappers and their `beui.morphingTabs` and `beui.fileTree` catalog namespaces. The panel now uses a local segmented tab bar, a local accessible layer tree and its own search and filter controls. `shared-layout-bg.tsx` stays because `animated-sidebar.tsx` still renders it.
15. The Inspector refactor gave `SelectTrigger` optional `radius`, `aria-label` and `aria-labelledby` props so compact selects keep the panel radius and expose a programmatic label. When `aria-label` is set, the trigger appends the registered selected option label if the visible value is missing, keeping the label-in-name rule satisfied for existing selects. `Switch` gained an optional `indeterminate` state (announced as mixed) and `controlClassName` for coarse-pointer sizing. `CollapsibleContent` sets `overflow: visible` while open so the Inspector color picker popover can extend past its section; the closed state still clips to its collapsed height. Existing callers keep the default pill radius and switch behavior.
16. `ContextMenuTrigger` cancels a pending touch or pen long press when a second finger lands or a non-primary pointer arrives, so a two-finger pan or pinch on the stage never opens the context menu over the gesture.
17. `MorphingModal` keeps the body wrapper and view wrappers as a min-h-0 flex column and accepts an optional `padded` prop (default `true`). `AppModal` passes `padded={false}` so its fixed header and `flex-1 overflow-y-auto` body can scroll inside the 88dvh panel instead of being clipped by the outer overflow-hidden frame. `AppModal` also accepts `bodyScroll={false}` so the template picker can scroll its own grid between fixed tabs and a fixed pagination footer.
18. `dropdown-menu/item-base.tsx` leaves the icon color to an explicit `text-*` class when one is present (`[&_svg:not([class*='text-'])]:text-muted-foreground`), matching the existing size exception. Menu rows can then tint icons inside framed icon chips (for example lilac primary chips) without changing the default muted icon color.

## Component mapping

| beUI slug | Wrapper | Editor use |
| --- | --- | --- |
| `action-swap-blur` | `ui/button.tsx` | Top-bar Export label swap |
| `animated-badge` | `ui/badge.tsx` | Save status pill, project badges |
| `animated-sidebar` | `ui/sidebar.tsx` | Desktop left panel |
| `animated-toast-stack` | `ui/toaster.tsx` | Undo toasts and notifications |
| `breadcrumb` | `ui/breadcrumb.tsx` | Inspector path |
| `button-base` / `button-stateful` | `ui/button.tsx` | Buttons, Publish stateful button |
| `button-magnetic` | `ui/magnetic.tsx` | Landing CTA button and secondary link hover |
| `card` | `ui/card.tsx` | Project cards in the project manager |
| `checkbox` | `ui/checkbox.tsx` | Layer and option checkboxes |
| `collapsible` | `ui/collapsible.tsx` | Inspector sections |
| `color-picker` | `ui/color-picker.tsx` | Theme studio token color pickers |
| `command-palette` | `ui/command.tsx` | Ctrl/Cmd+K command palette |
| `context-menu` | `ui/context-menu.tsx` | Canvas right-click and long-press menu; extended with an optional viewport boundary, height cap and upward flip for the stage, and a second finger cancels a pending long press |
| `dock` | `ui/dock.tsx` | Phone bottom tab bar and UI kit tests |
| `dropdown-menu` | `ui/dropdown.tsx` | Project, zoom and language menus |
| `expandable-control` | `ui/expandable.tsx` | Wrapper kept for the UI kit; the stage zoom HUD uses first-class buttons instead |
| `input` | `ui/input.tsx` | Inspector and dialog fields |
| `morphing-modal` | `ui/modal.tsx` | Projects, templates, settings and shortcuts dialogs |
| `pagination` | `ui/pagination.tsx` | Template picker pages |
| `radio` | `ui/radio.tsx` | Language radio group in settings |
| `range-slider` / `range-slider-bubble` | `ui/slider.tsx` | Opacity and volume sliders; bubble variant reserved for the timeline step |
| `scroll-animation` | `ui/scroll.tsx` | Landing reading progress bar and section reveals |
| `select` | `ui/select.tsx` | Inspector and settings selects |
| `shader-background` | `ui/shader-background.tsx` | Desktop landing hero background, Dusk mesh gradient |
| `text-animation` | `ui/text-motion.tsx` | Landing heading shimmer, gallery count cascade and CTA reveal |
| `wave-reveal` | `ui/wave-reveal.tsx` | Gallery Dusk and Paper preview transition |
| `switch` | `ui/switch.tsx` | Visible, locked, snap, loop, static and sound switches |
| `tabs` | `ui/tabs.tsx` | Preview theme toggle and template categories |
| `tooltip` | `ui/tooltip.tsx`, `ui/icon-button.tsx` | Icon button tooltips |

## Vendored files

| File | Source slug | Registry version |
| --- | --- | --- |
| `action-swap-blur.tsx` | `action-swap-blur` | 2026-12-24 |
| `action-swap.tsx` | `action-swap-blur` | 2026-12-24 |
| `animated-badge.tsx` | `animated-badge` | 2026-12-24 |
| `animated-sidebar.tsx` | `animated-sidebar` | 2026-12-19 |
| `animated-sidebar/context.ts` | `animated-sidebar` | 2026-12-19 |
| `animated-sidebar/menu-button.tsx` | `animated-sidebar` | 2026-12-19 |
| `animated-sidebar/menu-sub-button.tsx` | `animated-sidebar` | 2026-12-19 |
| `animated-sidebar/mobile-sidebar.tsx` | `animated-sidebar` | 2026-12-19 |
| `animated-sidebar/motion.ts` | `animated-sidebar` | 2026-12-19 |
| `animated-sidebar/use-is-mobile.ts` | `animated-sidebar` | 2026-12-19 |
| `animated-toast-stack.tsx` | `animated-toast-stack` | 2026-12-24 |
| `animated-toast-stack/status-icon.tsx` | `animated-toast-stack` | 2026-12-24 |
| `animated-toast-stack/toast-body.tsx` | `animated-toast-stack` | 2026-12-24 |
| `animated-toast-stack/toast-store.ts` | `animated-toast-stack` | 2026-12-24 |
| `animated-toast-stack/types.ts` | `animated-toast-stack` | 2026-12-24 |
| `animated-toast-stack/use-animated-toast-stack.ts` | `animated-toast-stack` | 2026-12-24 |
| `animated-toast-stack/use-toast-timers.ts` | `animated-toast-stack` | 2026-12-24 |
| `breadcrumb.tsx` | `breadcrumb` | 2026-11-30 |
| `button/base.tsx` | `button-base` | 2026-12-24 |
| `button/magnetic.tsx` | `button-magnetic` | 2026-12-24 |
| `button/stateful.tsx` | `button-stateful` | 2026-12-24 |
| `card.tsx` | `card` | 2026-12-24 |
| `checkbox.tsx` | `checkbox` | 2026-11-10 |
| `collapsible.tsx` | `collapsible` | 2026-12-23 |
| `color-picker.tsx` | `color-picker` | 2026-12-24 |
| `command-palette.tsx` | `command-palette` | 2026-11-30 |
| `context-menu.tsx` | `context-menu` | 2026-11-30 |
| `dock.tsx` | `dock` | 2026-10-18 |
| `dropdown-menu.tsx` | `dropdown-menu` | 2026-11-30 |
| `dropdown-menu/context.ts` | `dropdown-menu` | 2026-11-30 |
| `dropdown-menu/item-base.tsx` | `dropdown-menu` | 2026-11-30 |
| `dropdown-menu/menu-panel.tsx` | `dropdown-menu` | 2026-11-30 |
| `dropdown-menu/placement.ts` | `dropdown-menu` | 2026-11-30 |
| `expandable-control.tsx` | `expandable-control` | 2026-12-24 |
| `input.tsx` | `input` | 2026-11-24 |
| `magnetic.tsx` | `button-magnetic` | 2026-12-24 |
| `menu/menu-item-highlight.tsx` | `select` | 2026-12-23 |
| `menu/use-menu-navigation.ts` | `context-menu` | 2026-11-30 |
| `morphing-modal.tsx` | `morphing-modal` | 2026-11-30 |
| `pagination.tsx` | `pagination` | 2026-11-10 |
| `popover-morph.tsx` | `breadcrumb` | 2026-11-30 |
| `popover-position.ts` | `select` | 2026-12-23 |
| `radio.tsx` | `radio` | 2026-12-23 |
| `range-slider-bubble.tsx` | `range-slider-bubble` | 2026-12-24 |
| `range-slider.tsx` | `range-slider` | 2026-12-24 |
| `scroll-progress.tsx` | `scroll-progress` | 2026-12-24 |
| `scroll-reveal.tsx` | `scroll-reveal` | 2026-12-24 |
| `select.tsx` | `select` | 2026-12-23 |
| `shader-background.tsx` | `shader-background` | 2026-12-14 |
| `shared-layout-bg.tsx` | `file-tree` | 2026-12-24 |
| `switch.tsx` | `switch` | 2026-11-25 |
| `tabs.tsx` | `tabs` | 2026-12-14 |
| `text-cascade.tsx` | `text-cascade` | 2026-12-24 |
| `text-reveal.tsx` | `text-reveal` | 2026-12-24 |
| `text-shimmer.tsx` | `text-shimmer` | 2026-12-24 |
| `tooltip-surface.tsx` | `animated-toast-stack` | 2026-12-24 |
| `tooltip.tsx` | `tooltip` | 2026-12-24 |
| `wave-reveal.tsx` | `wave-reveal` | 2026-12-14 |
| `tooltip/grace.ts` | `animated-toast-stack` | 2026-12-24 |
| `tooltip/positioner.tsx` | `animated-toast-stack` | 2026-12-24 |
| `tooltip/use-position.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/audio-context.ts` | `alert` | 2026-12-24 |
| `lib/color.ts` | `color-picker` | 2026-12-24 |
| `lib/command-search.ts` | `command-palette` | 2026-11-30 |
| `lib/dev-warn.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/ease.ts` | `action-swap-blur` | 2026-12-24 |
| `lib/focusable.ts` | `animated-sidebar` | 2026-12-19 |
| `lib/hooks/use-dismiss.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/hooks/use-focus-trap.ts` | `animated-sidebar` | 2026-12-19 |
| `lib/hooks/use-hover-capable.ts` | `alert` | 2026-12-24 |
| `lib/hooks/use-hover-gesture.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/hooks/use-hydrated.ts` | `alert` | 2026-12-24 |
| `lib/hooks/use-listbox.ts` | `select` | 2026-12-23 |
| `lib/hooks/use-on-open.ts` | `select` | 2026-12-23 |
| `lib/hooks/use-row-cursor.ts` | `select` | 2026-12-23 |
| `lib/hooks/use-slider.ts` | `range-slider` | 2026-12-24 |
| `lib/hooks/use-tap-gesture.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/hooks/use-touch-capable.ts` | `command-palette` | 2026-11-30 |
| `lib/i18n.tsx` | `alert` | 2026-12-24 |
| `lib/layers.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/merge-refs.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/presence-gate.tsx` | `alert` | 2026-12-24 |
| `lib/scroll-lock.ts` | `animated-sidebar` | 2026-12-19 |
| `lib/text-shimmer.ts` | `text-shimmer` | 2026-12-24 |
| `lib/sound.tsx` | `alert` | 2026-12-24 |
| `lib/sounds/close.ts` | `select` | 2026-12-23 |
| `lib/sounds/engine.ts` | `alert` | 2026-12-24 |
| `lib/sounds/error.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/sounds/notify.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/sounds/open.ts` | `select` | 2026-12-23 |
| `lib/sounds/pop.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/sounds/press.ts` | `alert` | 2026-12-24 |
| `lib/sounds/select.ts` | `alert` | 2026-12-24 |
| `lib/sounds/success.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/sounds/tick.ts` | `range-slider` | 2026-12-24 |
| `lib/sounds/toggle.ts` | `card` | 2026-12-24 |
| `lib/touch.ts` | `animated-toast-stack` | 2026-12-24 |
| `lib/utils.ts` | `action-swap-blur` | 2026-12-24 |
