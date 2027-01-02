import { Layers, Minimize, Play, Plus, SlidersHorizontal, X } from '@keyline-icons/react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { Dock, DockItem } from '@/components/ui/dock';
import { SoundProvider } from '@/components/ui/sound';
import { useFocusTrap } from '@/components/ui/focus';
import { IconButton } from '@/components/ui/icon-button';
import { AnimatedSidebar, AnimatedSidebarProvider } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { I18nProvider, useI18n } from '@/i18n/provider';
import { SPRING_PANEL } from '@/lib/ease';
import { decodeShareJson, extractShareToken } from '@/lib/share';
import { cn } from '@/lib/utils';
import { playSound } from '@/lib/sound';
import { showToast } from './feedback';
import { loadCommandPalette, loadDialogs, warmEditorLazyChunks } from './lazyChunks';
import { useBreakpoint, type Breakpoint } from './hooks/useMediaQuery';
import { useEditorShortcuts } from './useEditorShortcuts';
import { useEditorStore, type MobilePanel } from './store';
import { TEMPLATE_META } from './project';
import { CanvasStage } from './components/CanvasStage';
import { LeftPanel, LeftPanelBody } from './components/LeftPanel';
import { Inspector } from './components/Inspector';
import { TimelineDock } from './components/TimelineDock';
import { TopBar } from './components/TopBar';
import { Kbd } from './components/toolbar/ToolbarKit';

// Dialogs and the command palette are dynamic chunks so their code, the
// archive and share helpers and the virtual list stay out of the editor entry
// chunk. They are warmed after the entry module runs and mounted from a module
// cache once loaded. A manual loader is used instead of React.lazy because a
// suspended dialog retry loop while the card plays delayed opening by seconds.
let DialogsComponent: ComponentType | null = null;
let CommandPaletteComponent: ComponentType | null = null;

warmEditorLazyChunks();

function LazyDialogs() {
  const modal = useEditorStore((state) => state.modal);
  const [Component, setComponent] = useState<ComponentType | null>(() => DialogsComponent);

  useEffect(() => {
    if (!modal || Component) return;
    let cancelled = false;
    void loadDialogs().then((module) => {
      DialogsComponent = module.Dialogs;
      if (!cancelled) setComponent(() => module.Dialogs);
    });
    return () => {
      cancelled = true;
    };
  }, [modal, Component]);

  // Keep the loaded dialogs mounted so closing plays the modal exit motion.
  if (!Component) return null;
  return <Component />;
}

/**
 * Mounts the command palette on first use. Until it is mounted a lightweight
 * Ctrl/Cmd+K listener opens it; afterwards the palette owns that shortcut.
 */
function LazyCommandPaletteLayer() {
  const open = useEditorStore((state) => state.commandOpen);
  const [Component, setComponent] = useState<ComponentType | null>(() => CommandPaletteComponent);

  useEffect(() => {
    if (!Component) return;
    CommandPaletteComponent = Component;
  }, [Component]);

  useEffect(() => {
    if (Component || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      useEditorStore.getState().setCommandOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [Component]);

  useEffect(() => {
    if (!open || Component) return;
    let cancelled = false;
    void loadCommandPalette().then((module) => {
      CommandPaletteComponent = module.CommandPaletteLayer;
      if (!cancelled) setComponent(() => module.CommandPaletteLayer);
    });
    return () => {
      cancelled = true;
    };
  }, [open, Component]);

  // Once loaded the palette stays mounted so it keeps owning Ctrl/Cmd+K.
  if (!Component) return null;
  return <Component />;
}

function DesktopWorkspace() {
  const { t } = useI18n();
  const leftOpen = useEditorStore((state) => state.leftOpen);
  const rightOpen = useEditorStore((state) => state.rightOpen);
  const focusMode = useEditorStore((state) => state.focusMode);
  const setLeftOpen = useEditorStore((state) => state.setLeftOpen);

  return (
    <div className="flex min-h-0 flex-1">
      <AnimatedSidebarProvider
        open={leftOpen}
        onOpenChange={setLeftOpen}
        keyboardShortcut={false}
        style={{ '--sidebar-width': '288px' } as CSSProperties}
        className="h-full min-h-0 min-w-0 flex-1"
      >
        <div className="hidden h-full shrink-0 lg:block">
          <AnimatedSidebar
            collapsible="offcanvas"
            variant="sidebar"
            ariaLabel={t('left.asideLabel')}
            className="h-full"
            panelClassName="n-sidebar-panel"
          >
            <LeftPanel />
          </AnimatedSidebar>
        </div>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1">
            <CanvasStage />
          </div>
          {focusMode ? null : <TimelineDock />}
        </main>
        {rightOpen ? (
          <div className="hidden h-full w-[var(--right-panel-width)] shrink-0 lg:block">
            <Inspector />
          </div>
        ) : null}
      </AnimatedSidebarProvider>
    </div>
  );
}

function TabletDrawer({
  side,
  open,
  title,
  onClose,
  children,
}: {
  side: 'left' | 'right';
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLElement | null>(null);
  useFocusTrap(open, panelRef, { onEscape: onClose });

  return (
    <AnimatePresence>
      {open ? (
        <motion.button
          key="scrim"
          type="button"
          aria-label={t('common.close')}
          tabIndex={-1}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
        />
      ) : null}
      {open ? (
        <motion.aside
          key="drawer"
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ x: side === 'left' ? '-100%' : '100%' }}
          animate={{ x: 0 }}
          exit={{ x: side === 'left' ? '-100%' : '100%' }}
          transition={SPRING_PANEL}
          className={cn(
            'fixed inset-y-0 z-50 flex w-[min(340px,90vw)] flex-col border-border bg-background shadow-2xl outline-none',
            side === 'left' ? 'left-0 border-r' : 'right-0 border-l',
          )}
          data-testid={`tablet-drawer-${side}`}
        >
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
            <span className="text-xs font-semibold text-muted-foreground">{title}</span>
            <IconButton label={t('common.close')} size="sm" onClick={onClose}>
              <X className="size-4" aria-hidden="true" />
            </IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

function TabletWorkspace() {
  const { t } = useI18n();
  const leftOpen = useEditorStore((state) => state.leftOpen);
  const rightOpen = useEditorStore((state) => state.rightOpen);
  const focusMode = useEditorStore((state) => state.focusMode);
  const setLeftOpen = useEditorStore((state) => state.setLeftOpen);
  const setRightOpen = useEditorStore((state) => state.setRightOpen);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <CanvasStage />
        </main>
      </div>
      {focusMode ? null : <TimelineDock />}
      <TabletDrawer side="left" open={leftOpen} title={t('left.asideLabel')} onClose={() => setLeftOpen(false)}>
        <LeftPanel />
      </TabletDrawer>
      <TabletDrawer side="right" open={rightOpen} title={t('inspector.title')} onClose={() => setRightOpen(false)}>
        <Inspector embedded />
      </TabletDrawer>
    </div>
  );
}

function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLElement | null>(null);
  useFocusTrap(open, panelRef, { onEscape: onClose });

  return (
    <AnimatePresence>
      {open ? (
        <motion.button
          key="scrim"
          type="button"
          aria-label={t('common.close')}
          tabIndex={-1}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
        />
      ) : null}
      {open ? (
        <motion.section
          key="sheet"
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={SPRING_PANEL}
          data-testid="bottom-sheet"
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[82dvh] min-h-[42dvh] flex-col overflow-hidden rounded-t-2xl border-t border-border bg-background shadow-2xl outline-none"
        >
          <div className="flex shrink-0 flex-col items-center gap-1 border-b border-border pb-2 pt-1.5">
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-border" />
            <div className="flex w-full items-center justify-between px-3">
              <span className="text-xs font-semibold text-muted-foreground">{title}</span>
              <IconButton label={t('common.close')} size="sm" onClick={onClose}>
                <X className="size-4" aria-hidden="true" />
              </IconButton>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">{children}</div>
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}

function PhoneWorkspace() {
  const { t } = useI18n();
  const activePanel = useEditorStore((state) => state.activeMobilePanel);
  const focusMode = useEditorStore((state) => state.focusMode);
  const setActivePanel = useEditorStore((state) => state.setActiveMobilePanel);

  const tabs: Array<{ id: Exclude<MobilePanel, null>; label: string; icon: ReactNode }> = [
    { id: 'blocks', label: t('left.blocks'), icon: <Plus className="size-5" aria-hidden="true" /> },
    { id: 'layers', label: t('left.layers'), icon: <Layers className="size-5" aria-hidden="true" /> },
    { id: 'inspector', label: t('inspector.title'), icon: <SlidersHorizontal className="size-5" aria-hidden="true" /> },
    { id: 'timeline', label: t('timeline.phoneTab'), icon: <Play className="size-5" aria-hidden="true" /> },
  ];
  const titles: Record<Exclude<MobilePanel, null>, string> = {
    blocks: t('left.asideLabel'),
    layers: t('left.asideLabel'),
    inspector: t('inspector.title'),
    timeline: t('timeline.title'),
  };
  const leftSheetOpen = activePanel === 'blocks' || activePanel === 'layers';

  const toggle = (id: Exclude<MobilePanel, null>) => {
    setActivePanel(activePanel === id ? null : id);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <CanvasStage />
      </main>
      {focusMode ? null : (
        <div className="relative z-30 flex h-16 shrink-0 items-center justify-center border-t border-border bg-card/95 px-3 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <Dock size={44} className="border-border bg-card/90 shadow-none">
            {tabs.map((tab) => (
              <DockItem
                key={tab.id}
                active={activePanel === tab.id}
                onClick={() => toggle(tab.id)}
                aria-label={tab.label}
              >
                {tab.icon}
              </DockItem>
            ))}
          </Dock>
        </div>
      )}
      <BottomSheet
        open={activePanel !== null}
        title={activePanel ? titles[activePanel] : ''}
        onClose={() => setActivePanel(null)}
      >
        {leftSheetOpen ? <LeftPanelBody /> : null}
        {activePanel === 'inspector' ? <Inspector embedded /> : null}
        {activePanel === 'timeline' ? <TimelineDock embedded /> : null}
      </BottomSheet>
    </div>
  );
}

/** Floating way out of focus mode, reachable by pointer, touch and keyboard. */
function FocusExit() {
  const { t } = useI18n();
  const setFocusMode = useEditorStore((state) => state.setFocusMode);
  const breakpoint = useBreakpoint();
  // On phone the bottom-left zoom HUD shares the bottom edge, and true screen
  // centering under the top bar would overlap the coarse tool rail. The exit
  // sits at the top instead, centered in the free space right of the rail.
  const isPhone = breakpoint === 'phone';
  return (
    <div
      className={cn(
        'pointer-events-none fixed z-40 flex justify-center',
        isPhone ? 'left-[128px] right-3 top-16' : 'inset-x-0 bottom-4 px-4 pb-[env(safe-area-inset-bottom)]',
      )}
    >
      <button
        type="button"
        data-testid="focus-exit"
        onClick={() => {
          setFocusMode(false);
          playSound('expand');
        }}
        className="pointer-events-auto group inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-primary/45 bg-card/95 py-1 pl-1.5 pr-2 text-xs font-semibold text-foreground shadow-[0_18px_44px_-20px_rgba(0,0,0,0.95),0_0_0_1px_rgba(221,221,245,0.06)] ring-1 ring-inset ring-primary/15 outline-none backdrop-blur-md transition-[color,background-color,border-color,box-shadow] hover:border-primary/80 hover:bg-card hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-12"
      >
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full border border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.10)] transition-colors group-hover:bg-primary/25"
        >
          <Minimize className="size-3.5" />
        </span>
        <span className="whitespace-nowrap">{t('focus.exit')}</span>
        <Kbd className="ml-0.5 h-6 rounded-md border-border/80 bg-background/70 px-1.5 text-[10px]">F</Kbd>
      </button>
    </div>
  );
}

function EditorShell() {
  const { t } = useI18n();
  useEditorShortcuts();
  const breakpoint = useBreakpoint();
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const focusMode = useEditorStore((state) => state.focusMode);
  const rightOpen = useEditorStore((state) => state.rightOpen);
  const quotaWarnedRef = useRef(false);
  const previousRef = useRef<Breakpoint | null>(null);

  useEffect(() => {
    if (saveStatus === 'error') {
      if (!quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        showToast(t('toast.quota'), 'error');
      }
    } else {
      quotaWarnedRef.current = false;
    }
  }, [saveStatus, t]);

  // Share links load the encoded project as a new local project and clear the
  // hash. The hashchange listener also handles pasting a share link into the
  // address bar of an already open editor tab.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const loadSharedFromHash = () => {
      const shareToken = extractShareToken(window.location.hash);
      if (!shareToken) return false;
      const json = decodeShareJson(shareToken);
      const state = useEditorStore.getState();
      if (json && state.importProjectFromJson(json, { freshId: true })) {
        showToast(t('toast.sharedLoaded'), 'success');
        playSound('success');
      } else {
        showToast(t('toast.shareInvalid'), 'error');
        playSound('error');
      }
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      return true;
    };
    loadSharedFromHash();
    const onHashChange = () => {
      loadSharedFromHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [t]);

  // Landing deep links: ?starter=handle opens the starter flow with the handle
  // prefilled and ?template=id opens that template as a new project.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const starter = params.get('starter');
    const template = params.get('template');
    if (starter !== null) {
      useEditorStore.getState().setModal('starter');
      return;
    }
    if (!template) return;
    const state = useEditorStore.getState();
    const meta = TEMPLATE_META.find((item) => item.id === template);
    if (!meta) return;
    if (state.openTemplateAsNewProject(template, t(meta.labelKey))) {
      showToast(t('toast.templateOpened', { name: t(meta.labelKey) }), 'success');
      playSound('success');
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
    }
  }, []);

  useEffect(() => {
    if (previousRef.current === breakpoint) return;
    previousRef.current = breakpoint;
    const state = useEditorStore.getState();
    if (state.focusMode) state.setFocusMode(false);
    state.setActiveMobilePanel(null);
    if (breakpoint === 'desktop') {
      state.setLeftOpen(true);
      state.setRightOpen(true);
      state.setTimelineOpen(true);
    } else if (breakpoint === 'tablet') {
      state.setLeftOpen(false);
      state.setRightOpen(false);
      state.setTimelineOpen(true);
    }
    const frame = requestAnimationFrame(() => {
      useEditorStore.getState().fitStage();
    });
    return () => cancelAnimationFrame(frame);
  }, [breakpoint]);

  return (
    <div className="n-editor-root" data-testid="editor-root" data-breakpoint={breakpoint}>
      <TopBar />
      {breakpoint === 'desktop' ? <DesktopWorkspace /> : null}
      {breakpoint === 'tablet' ? <TabletWorkspace /> : null}
      {breakpoint === 'phone' ? <PhoneWorkspace /> : null}
      {focusMode ? <FocusExit /> : null}
      <LazyCommandPaletteLayer />
      <LazyDialogs />
      <Toaster
        position={breakpoint === 'phone' ? 'top-center' : 'bottom-right'}
        offset={
          breakpoint === 'phone'
            ? { top: 72, right: 24, bottom: 24, left: 24 }
            : breakpoint === 'tablet'
              ? { bottom: 24, right: rightOpen ? 364 : 24 }
              : { bottom: 24, right: 336 }
        }
        mobileOffset={breakpoint === 'phone' ? { top: 72, right: 24, bottom: 24, left: 24 } : { bottom: 84, right: 12 }}
        closeButton
      />
    </div>
  );
}

export default function EditorApp() {
  return (
    <I18nProvider>
      <SoundProvider enabled={false}>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delay={250}>
            <EditorShell />
          </TooltipProvider>
        </MotionConfig>
      </SoundProvider>
    </I18nProvider>
  );
}

export { EditorShell };
