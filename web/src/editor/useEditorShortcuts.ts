import { useEffect } from 'react';
import { playSound } from '@/lib/sound';
import { detectLocale, readStoredLocale, translate } from '@/i18n/catalog';
import { showToast, showUndoToast } from './feedback';
import { toggleLeftPanel, toggleRightPanel } from './components/toolbar/panelToggles';
import { activeCardOf, isGestureActive, useEditorStore } from './store';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Global editor shortcuts. Text fields keep their native editing keys; modals
 * and the command palette own their own focus traps. Ctrl/Cmd+K is handled by
 * the command palette component itself.
 */
export function useEditorShortcuts(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const t = (key: string, values?: Record<string, string | number>) =>
      translate(readStoredLocale() ?? detectLocale(), key, values);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.key === 'Process') return;
      const state = useEditorStore.getState();
      const key = event.key;
      const lower = key.toLowerCase();
      const mod = event.metaKey || event.ctrlKey;
      const editable = isEditableTarget(event.target);
      const inOverlay = event.target instanceof Element && event.target.closest('[role="menu"], [role="dialog"], [role="listbox"]') !== null;

      if (key === 'Escape') {
        if (editable) return;
        if (state.modal || state.commandOpen) return;
        if (state.editingLayerId) {
          state.setEditingLayerId(null);
          return;
        }
        if (state.keySelection.length > 0) {
          state.setKeySelection([]);
          return;
        }
        if (state.selectedLayerIds.length > 0) state.clearSelection();
        else if (state.handTool) state.setHandTool(false);
        else if (state.focusMode) state.setFocusMode(false);
        return;
      }

      if (state.modal || state.commandOpen || editable || isGestureActive() || inOverlay) return;

      const toggleLoop = () => {
        const next = !(activeCardOf(state).timeline?.loop ?? false);
        state.updateCardSettings({ timeline: { loop: next } });
        playSound(next ? 'toggleOn' : 'toggleOff');
      };
      const toggleTheme = () => {
        state.setPreviewTheme(state.previewTheme === 'dusk' ? 'paper' : 'dusk');
        playSound('toggleOn');
      };
      const toggleFocus = () => {
        state.toggleFocusMode();
        playSound(state.focusMode ? 'expand' : 'collapse');
      };

      if (mod && event.altKey && event.code === 'KeyB') {
        event.preventDefault();
        toggleRightPanel();
        return;
      }
      if (mod && !event.altKey && event.code === 'KeyB') {
        event.preventDefault();
        toggleLeftPanel();
        return;
      }
      if (mod && event.shiftKey && event.code === 'KeyE') {
        event.preventDefault();
        state.setModal('export');
        playSound('open');
        return;
      }
      if (mod && event.shiftKey && event.code === 'KeyP') {
        event.preventDefault();
        state.setModal('publish');
        playSound('open');
        return;
      }
      if (!mod && !event.altKey && !event.repeat && !event.shiftKey) {
        if (lower === 'r') {
          event.preventDefault();
          state.replayCard();
          playSound('play');
          return;
        }
        if (lower === 'l') {
          event.preventDefault();
          toggleLoop();
          return;
        }
        if (lower === 't') {
          event.preventDefault();
          toggleTheme();
          return;
        }
        if (lower === 'f') {
          event.preventDefault();
          toggleFocus();
          return;
        }
        if (lower === 'h') {
          event.preventDefault();
          const next = !state.handTool;
          state.setHandTool(next);
          state.dismissStageHint();
          playSound(next ? 'toggleOn' : 'toggleOff');
          return;
        }
        if (lower === 'v') {
          event.preventDefault();
          if (state.handTool) playSound('select');
          state.setHandTool(false);
          state.dismissStageHint();
          return;
        }
      }

      if (mod && lower === 'z') {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (mod && lower === 'y') {
        event.preventDefault();
        state.redo();
        return;
      }
      if (mod && lower === 's') {
        event.preventDefault();
        const ok = state.persistNow();
        showToast(t(ok ? 'status.saved' : 'status.error'), ok ? 'success' : 'error');
        return;
      }
      if (mod && lower === 'd') {
        event.preventDefault();
        const ids = state.selectedLayerIds;
        if (ids.length === 0) return;
        const created = state.duplicateLayers(ids);
        if (created.length > 0) {
          playSound('copy');
          showUndoToast(t('toast.duplicated', { count: created.length }));
        }
        return;
      }
      if (mod && lower === 'c') {
        if (state.selectedLayerIds.length === 0) return;
        event.preventDefault();
        const count = state.copySelection();
        if (count > 0) playSound('copy');
        return;
      }
      if (mod && lower === 'v') {
        event.preventDefault();
        const ids = state.pasteClipboard();
        if (ids.length > 0) {
          playSound('paste');
          showUndoToast(t('toast.pastedLayers', { count: ids.length }));
        }
        return;
      }
      if (mod && lower === 'a') {
        event.preventDefault();
        state.selectAllLayers();
        return;
      }
      if (mod && key === ']') {
        event.preventDefault();
        if (state.selectedLayerIds.length === 1) {
          if (event.shiftKey) state.bringToFront();
          else state.bringForward();
          playSound('reorder');
        }
        return;
      }
      if (mod && key === '[') {
        event.preventDefault();
        if (state.selectedLayerIds.length === 1) {
          if (event.shiftKey) state.sendToBack();
          else state.sendBackward();
          playSound('reorder');
        }
        return;
      }
      if (mod && !event.shiftKey && (key === '0' || event.code === 'Digit0' || event.code === 'Numpad0')) {
        event.preventDefault();
        state.resetZoom();
        return;
      }
      if (mod && (key === '=' || key === '+')) {
        event.preventDefault();
        state.zoomBy(1.2);
        return;
      }
      if (mod && key === '-') {
        event.preventDefault();
        state.zoomBy(1 / 1.2);
        return;
      }
      if (event.shiftKey && (key === '!' || key === '1')) {
        event.preventDefault();
        state.fitStage();
        return;
      }
      if (key === '?') {
        event.preventDefault();
        state.setModal('shortcuts');
        return;
      }
      if (key === 'Delete' || key === 'Backspace') {
        if (state.keySelection.length > 0) {
          event.preventDefault();
          const removed = state.deleteKeyframes(state.keySelection);
          if (removed > 0) playSound('delete');
          return;
        }
        if (state.selectedLayerIds.length === 0) return;
        event.preventDefault();
        const count = state.deleteLayers();
        if (count > 0) {
          playSound('delete');
          showUndoToast(t('toast.deletedLayers', { count }));
        }
        return;
      }
      if (key.startsWith('Arrow')) {
        if (state.selectedLayerIds.length === 0) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
        const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
        state.nudgeSelection(dx, dy);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
