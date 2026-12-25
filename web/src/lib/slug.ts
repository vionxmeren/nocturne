/** Turns a project or card name into a safe lowercase file or path segment. */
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
