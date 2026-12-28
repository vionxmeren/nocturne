import { playSound } from '@/lib/sound';
import { breakpointForWidth } from '../../hooks/useMediaQuery';
import { useEditorStore } from '../../store';

/**
 * Toggle the left panel for the current viewport. Desktop and tablet toggle the
 * sidebar/drawer; phone opens or closes the Layers bottom sheet.
 */
export function toggleLeftPanel(): void {
  const state = useEditorStore.getState();
  const isPhone = breakpointForWidth(window.innerWidth) === 'phone';
  const next = isPhone ? state.activeMobilePanel !== 'layers' : !state.leftOpen;
  if (state.focusMode) state.setFocusMode(false);
  if (isPhone) state.setActiveMobilePanel(next ? 'layers' : null);
  else state.setLeftOpen(next);
  playSound(next ? 'expand' : 'collapse');
}

/** Toggle the right panel: Inspector sidebar, drawer or bottom sheet. */
export function toggleRightPanel(): void {
  const state = useEditorStore.getState();
  const isPhone = breakpointForWidth(window.innerWidth) === 'phone';
  const next = isPhone ? state.activeMobilePanel !== 'inspector' : !state.rightOpen;
  if (state.focusMode) state.setFocusMode(false);
  if (isPhone) state.setActiveMobilePanel(next ? 'inspector' : null);
  else state.setRightOpen(next);
  playSound(next ? 'expand' : 'collapse');
}
