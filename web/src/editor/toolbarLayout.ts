import { toolbarTierForWidth, type ToolbarTier } from './hooks/useMediaQuery';

export type SaveStatusMode = 'full' | 'dot';
export type PublishMode = 'labeled' | 'icon';

export interface ToolbarOverflow {
  /** Export is only moved into More on the phone tier. */
  export: boolean;
  /** Phone More carries the View section (panels, focus mode, fit, zoom to selection). */
  viewSection: boolean;
  theme: boolean;
  replay: boolean;
  loop: boolean;
  search: boolean;
}

export interface ToolbarLayout {
  tier: ToolbarTier;
  /** Fine-pointer desktop and wide tiers use the compact 48px bar and 32px controls. */
  compact: boolean;
  barClass: string;
  mark: boolean;
  wordmark: boolean;
  /** Phone project button shrinks inside the flexible identity group so the bar fits 320px. */
  projectFlex: boolean;
  projectMaxWidthClass: string;
  view: boolean;
  viewLabel: boolean;
  zoom: boolean;
  theme: boolean;
  themeLabels: boolean;
  undo: boolean;
  redo: boolean;
  replay: boolean;
  loop: boolean;
  search: boolean;
  save: SaveStatusMode;
  export: boolean;
  publish: PublishMode;
  more: boolean;
  overflow: ToolbarOverflow;
}

const NO_OVERFLOW: ToolbarOverflow = {
  export: false,
  viewSection: false,
  theme: false,
  replay: false,
  loop: false,
  search: false,
};

/**
 * Deterministic toolbar tiers. Every control that is not rendered in the bar is
 * listed in `overflow` and rendered in the More menu, so nothing becomes unreachable.
 */
export function resolveToolbarLayout(tier: ToolbarTier, coarsePointer: boolean): ToolbarLayout {
  const compact = (tier === 'desktop' || tier === 'wide') && !coarsePointer;

  if (tier === 'phone') {
    return {
      tier,
      compact: false,
      barClass: 'h-14',
      mark: false,
      wordmark: false,
      projectFlex: true,
      projectMaxWidthClass: 'max-w-40',
      view: false,
      viewLabel: false,
      zoom: false,
      theme: false,
      themeLabels: false,
      undo: true,
      redo: true,
      replay: false,
      loop: false,
      search: false,
      save: 'dot',
      export: false,
      publish: 'icon',
      more: true,
      overflow: { ...NO_OVERFLOW, export: true, viewSection: true, theme: true, replay: true, loop: true, search: true },
    };
  }

  if (!compact) {
    if (tier === 'tablet') {
      return {
        tier,
        compact: false,
        barClass: 'h-14',
        mark: true,
        wordmark: false,
        projectFlex: false,
        projectMaxWidthClass: 'max-w-36',
        view: true,
        viewLabel: false,
        zoom: true,
        theme: false,
        themeLabels: false,
        undo: true,
        redo: true,
        replay: false,
        loop: false,
        search: false,
        save: 'full',
        export: true,
        publish: 'labeled',
        more: true,
        overflow: { ...NO_OVERFLOW, theme: true, replay: true, loop: true, search: true },
      };
    }
    if (tier === 'desktop') {
      return {
        tier,
        compact: false,
        barClass: 'h-14',
        mark: true,
        wordmark: false,
        projectFlex: false,
        projectMaxWidthClass: 'max-w-40',
        view: true,
        viewLabel: false,
        zoom: true,
        theme: true,
        themeLabels: false,
        undo: true,
        redo: true,
        replay: true,
        loop: true,
        search: false,
        save: 'full',
        export: true,
        publish: 'labeled',
        more: true,
        overflow: { ...NO_OVERFLOW, search: true },
      };
    }
    // Coarse pointer on a wide screen: keep everything visible with touch targets.
    return {
      tier,
      compact: false,
      barClass: 'h-14',
      mark: true,
      wordmark: false,
      projectFlex: false,
      projectMaxWidthClass: 'max-w-36',
      view: true,
      viewLabel: true,
      zoom: true,
      theme: true,
      themeLabels: false,
      undo: true,
      redo: true,
      replay: true,
      loop: true,
      search: true,
      save: 'full',
      export: true,
      publish: 'labeled',
      more: true,
      overflow: { ...NO_OVERFLOW },
    };
  }

  if (tier === 'desktop') {
    return {
      tier,
      compact: true,
      barClass: 'h-12',
      mark: true,
      wordmark: false,
      projectFlex: false,
      projectMaxWidthClass: 'max-w-36',
      view: true,
      viewLabel: true,
      zoom: true,
      theme: true,
      themeLabels: false,
      undo: true,
      redo: true,
      replay: true,
      loop: true,
      search: true,
      save: 'full',
      export: true,
      publish: 'labeled',
      more: true,
      overflow: { ...NO_OVERFLOW },
    };
  }

  return {
    tier,
    compact: true,
    barClass: 'h-12',
    mark: true,
    wordmark: true,
    projectFlex: false,
    projectMaxWidthClass: 'max-w-36',
    view: true,
    viewLabel: true,
    zoom: true,
    theme: true,
    themeLabels: true,
    undo: true,
    redo: true,
    replay: true,
    loop: true,
    search: true,
    save: 'full',
    export: true,
    publish: 'labeled',
    more: true,
    overflow: { ...NO_OVERFLOW },
  };
}

export { toolbarTierForWidth };
