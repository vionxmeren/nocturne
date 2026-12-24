import { toast } from '@/components/ui/toaster';
import { detectLocale, readStoredLocale, translate } from '@/i18n/catalog';
import { useEditorStore } from './store';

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

/** Triggers a browser download for a text file. Returns false outside a browser. */
export function downloadTextFile(filename: string, content: string, mime = 'application/json'): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function slugifyFilePart(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'nocturne'
  );
}
