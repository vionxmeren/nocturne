import { toast } from '@/components/ui/toaster';
import { detectLocale, readStoredLocale, translate } from '@/i18n/catalog';
import { useEditorStore } from './store';

export { downloadBytes, downloadTextFile } from '@/lib/download';
export { slugifyFilePart } from '@/lib/slug';

function currentLocale() {
  return readStoredLocale() ?? detectLocale();
}

/** Shows a toast with an Undo action wired to the editor history. */
export function showUndoToast(message: string): void {
  const locale = currentLocale();
  toast(message, {
    action: {
      label: translate(locale, 'toast.undo'),
      onClick: () => {
        useEditorStore.getState().undo();
      },
    },
  });
}

export function showToast(message: string, kind: 'neutral' | 'success' | 'warning' | 'error' = 'neutral'): void {
  if (kind === 'success') toast.success(message);
  else if (kind === 'warning') toast.warning(message);
  else if (kind === 'error') toast.error(message);
  else toast(message);
}
