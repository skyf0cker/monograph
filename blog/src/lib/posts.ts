import { getCollection, type CollectionEntry } from 'astro:content';

export interface EnrichedPost {
  entry: CollectionEntry<'posts'>;
  slug: string;
  catalogNo: number;
  catalogLabel: string;
  formattedDate: string;
  readingMinutes: number;
}

/**
 * Formats a Date into `YYYY-MM-DD` using UTC parts to avoid timezone shifts
 * when parsing date-only YAML frontmatter (`2026-11-28`).
 */
export function formatDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Estimates reading time in minutes for mixed Chinese + English Markdown.
 */
export function estimateReadingMinutes(body: string | undefined): number {
  if (!body) return 1;
  const cleaned = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~\-|]/g, ' ');

  const cjkChars = (cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g) || [])
    .length;
  const latinWords = (
    cleaned
      .replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ')
      .match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []
  ).length;

  const minutes = cjkChars / 300 + latinWords / 200;
  return Math.max(1, Math.ceil(minutes));
}

/**
 * Returns all published (non-draft) posts sorted newest-first,
 * with automatic chronological 3-digit catalog numbering (`NO. 001`)
 * when frontmatter `no` is not explicitly provided.
 */
export async function getPublishedPosts(): Promise<EnrichedPost[]> {
  const allPosts = await getCollection('posts', ({ data }) => !data.draft);

  // Assign auto numbers in ascending chronological order
  const chronological = [...allPosts].sort((a, b) => {
    const diff = a.data.date.getTime() - b.data.date.getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  const enriched: EnrichedPost[] = chronological.map((entry, idx) => {
    const catalogNo = entry.data.no ?? idx + 1;
    const catalogLabel = `NO. ${String(catalogNo).padStart(3, '0')}`;
    return {
      entry,
      slug: entry.id,
      catalogNo,
      catalogLabel,
      formattedDate: formatDate(entry.data.date),
      readingMinutes: estimateReadingMinutes(entry.body),
    };
  });

  // Return newest first
  return enriched.sort((a, b) => {
    const diff = b.entry.data.date.getTime() - a.entry.data.date.getTime();
    if (diff !== 0) return diff;
    return b.catalogNo - a.catalogNo;
  });
}
