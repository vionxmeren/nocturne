function browserDownload(filename: string, blob: Blob): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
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

/** Triggers a browser download for a text file. Returns false outside a browser. */
export function downloadTextFile(filename: string, content: string, mime = 'application/json'): boolean {
  if (typeof Blob === 'undefined') return false;
  return browserDownload(filename, new Blob([content], { type: mime }));
}

/** Triggers a browser download for binary data. Returns false outside a browser. */
export function downloadBytes(filename: string, bytes: Uint8Array, mime = 'application/octet-stream'): boolean {
  if (typeof Blob === 'undefined') return false;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return browserDownload(filename, new Blob([copy], { type: mime }));
}
