/**
 * Lazy editor chunks. Dialogs and the command palette are split out of the
 * entry bundle and warmed once the editor module runs so they open without a
 * visible wait. Tests await `editorLazyChunksReady` before tearing down so a
 * warm-up import never outlives its test environment.
 */
export const loadDialogs = () => import('./components/Dialogs');
export const loadCommandPalette = () => import('./components/CommandPaletteLayer');

let warmed: Promise<unknown> | null = null;

export function warmEditorLazyChunks(): void {
  if (typeof window === 'undefined' || warmed) return;
  warmed = Promise.allSettled([loadDialogs(), loadCommandPalette()]);
}

export function editorLazyChunksReady(): Promise<unknown> {
  return warmed ?? Promise.resolve();
}
