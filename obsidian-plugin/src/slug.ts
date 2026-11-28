/**
 * Checks whether a string contains characters outside printable ASCII.
 */
export function hasNonAscii(input: string): boolean {
  return /[^\x20-\x7E]/.test(input);
}

/**
 * Computes a short deterministic base-36 FNV-1a hash (6 chars) for fallback slugs.
 */
export function shortHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(6, '0').slice(0, 6);
}

/**
 * Generates a URL-safe lowercase kebab-case slug from an input string.
 * If the input has no ASCII alphanumeric words (e.g. pure CJK title),
 * produces a stable deterministic fallback `post-<YYYY-MM-DD>-<hash>`.
 */
export function generateSlug(input: string, fallbackDate?: string): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (normalized.length > 0) {
    return normalized;
  }

  const datePart = fallbackDate && /^\d{4}-\d{2}-\d{2}$/.test(fallbackDate)
    ? fallbackDate
    : formatToday();
  return `post-${datePart}-${shortHash(input || 'untitled')}`;
}

/**
 * Validates that a user-provided slug is strictly URL-safe.
 */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim());
}

/**
 * Produces a URL-safe image filename preserving its lowercase extension.
 */
export function sanitizeFilename(rawPath: string): string {
  const stripped = rawPath.split('#')[0].split('?')[0];
  const base = stripped.split(/[\\/]/).pop() || 'image';
  const dotIdx = base.lastIndexOf('.');
  const rawStem = dotIdx > 0 ? base.slice(0, dotIdx) : base;
  const rawExt = dotIdx > 0 ? base.slice(dotIdx + 1).toLowerCase() : '';

  const asciiStem = rawStem
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const stem = asciiStem || `img-${shortHash(rawStem)}`;
  const ext = rawExt.replace(/[^a-z0-9]/g, '');

  return ext ? `${stem}.${ext}` : stem;
}

/**
 * Returns today's date in `YYYY-MM-DD` local format.
 */
export function formatToday(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
