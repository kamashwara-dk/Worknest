/** Converts a workspace name to a URL-safe slug, e.g. "Café Corp" → "cafe-corp". */
export function toSlug(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');
  // Names without Latin letters (e.g. "日本") would otherwise produce an empty URL.
  return slug || `workspace-${crypto.randomUUID().slice(0, 6)}`;
}
