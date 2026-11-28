import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { formatToday, generateSlug, sanitizeFilename } from './slug';
import type {
  BlogFrontmatter,
  ExtractedImage,
  TransformOptions,
  TransformResult,
} from './types';

const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
  'avif',
  'bmp',
  'ico',
]);

const CODE_SENTINEL_PREFIX = '\uE000MONOGRAPH_CODE_';
const CODE_SENTINEL_SUFFIX = '\uE001';

export interface ParsedNote {
  frontmatter: Record<string, unknown>;
  body: string;
}

/**
 * Parses YAML frontmatter and body from an Obsidian Markdown document.
 */
export function parseNote(rawMarkdown: string): ParsedNote {
  const cleaned = rawMarkdown.replace(/^\uFEFF/, '');
  const match = cleaned.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    // Handle empty frontmatter `---\n---`
    const emptyMatch = cleaned.match(/^---\r?\n---(?:\r?\n|$)/);
    if (emptyMatch) {
      return { frontmatter: {}, body: cleaned.slice(emptyMatch[0].length) };
    }
    return { frontmatter: {}, body: cleaned };
  }

  const rawYaml = match[1];
  const body = cleaned.slice(match[0].length);

  try {
    const parsed = parseYaml(rawYaml);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { frontmatter: parsed as Record<string, unknown>, body };
    }
  } catch {
    // Fall back to empty frontmatter if user wrote malformed YAML
  }

  return { frontmatter: {}, body };
}

function normalizeDate(value: unknown, fallback: string): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) return isoMatch[1];
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getUTCFullYear();
      const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
      const d = String(parsed.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  return fallback;
}

function normalizeTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim().replace(/^#/, ''))
      .filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/[,，]/)
      .map((item) => item.trim().replace(/^#/, ''))
      .filter(Boolean);
  }
  return [];
}

function isImagePath(target: string): boolean {
  const clean = target.split('#')[0].split('?')[0].trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx === -1) return false;
  const ext = clean.slice(dotIdx + 1).toLowerCase();
  return IMAGE_EXTENSIONS.has(ext);
}

function isRemoteOrPublishedUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    /^(?:https?:|data:|mailto:|#)/i.test(trimmed) ||
    trimmed.startsWith('/images/')
  );
}

function isDimensionToken(token: string): boolean {
  return /^\d+(?:x\d+)?$/i.test(token.trim());
}

function getFileStem(rawPath: string): string {
  const clean = rawPath.split('#')[0].split('?')[0];
  const base = clean.split(/[\\/]/).pop() || 'image';
  const dotIdx = base.lastIndexOf('.');
  return dotIdx > 0 ? base.slice(0, dotIdx) : base;
}

function escapeMarkdownTitle(title: string): string {
  return title.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function escapeMarkdownAlt(alt: string): string {
  return alt.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

/**
 * Protects fenced code blocks (``` or ~~~) by replacing them with sentinels.
 */
function protectFencedCodeBlocks(
  text: string,
  placeholders: string[]
): string {
  const lines = text.split('\n');
  const out: string[] = [];

  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let buffer: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (!inFence) {
      const openMatch = line.match(/^[ \t]{0,3}(`{3,}|~{3,})/);
      if (openMatch) {
        inFence = true;
        fenceChar = openMatch[1][0];
        fenceLen = openMatch[1].length;
        buffer = [line];
        continue;
      }
      out.push(line);
    } else {
      buffer.push(line);
      const closeRegex = new RegExp(
        `^[ \\t]{0,3}${fenceChar}{${fenceLen},}[ \\t]*\\r?$`
      );
      if (closeRegex.test(line)) {
        const idx = placeholders.length;
        placeholders.push(buffer.join('\n'));
        out.push(`${CODE_SENTINEL_PREFIX}${idx}${CODE_SENTINEL_SUFFIX}`);
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
        buffer = [];
      }
    }
  }

  // Unclosed fence at EOF: still protect it verbatim
  if (inFence && buffer.length > 0) {
    const idx = placeholders.length;
    placeholders.push(buffer.join('\n'));
    out.push(`${CODE_SENTINEL_PREFIX}${idx}${CODE_SENTINEL_SUFFIX}`);
  }

  return out.join('\n');
}

/**
 * Protects inline code spans (`...`, ``...``) by replacing them with sentinels.
 */
function protectInlineCode(text: string, placeholders: string[]): string {
  let result = '';
  let i = 0;
  const len = text.length;

  while (i < len) {
    if (text[i] === '`') {
      let tickCount = 0;
      while (i + tickCount < len && text[i + tickCount] === '`') {
        tickCount += 1;
      }
      const delimiter = '`'.repeat(tickCount);
      let searchFrom = i + tickCount;
      let closeIdx = -1;

      while (searchFrom < len) {
        const candidate = text.indexOf(delimiter, searchFrom);
        if (candidate === -1) break;
        const beforeOk = candidate === 0 || text[candidate - 1] !== '`';
        const afterOk =
          candidate + tickCount >= len || text[candidate + tickCount] !== '`';
        if (beforeOk && afterOk) {
          closeIdx = candidate;
          break;
        }
        searchFrom = candidate + 1;
      }

      if (closeIdx !== -1) {
        const span = text.slice(i, closeIdx + tickCount);
        const idx = placeholders.length;
        placeholders.push(span);
        result += `${CODE_SENTINEL_PREFIX}${idx}${CODE_SENTINEL_SUFFIX}`;
        i = closeIdx + tickCount;
        continue;
      }

      // Unmatched backticks: copy literally
      result += delimiter;
      i += tickCount;
      continue;
    }

    result += text[i];
    i += 1;
  }

  return result;
}

function restorePlaceholders(text: string, placeholders: string[]): string {
  // Restore from highest index downward in case of any ordering dependency
  let result = text;
  for (let i = placeholders.length - 1; i >= 0; i -= 1) {
    const token = `${CODE_SENTINEL_PREFIX}${i}${CODE_SENTINEL_SUFFIX}`;
    result = result.split(token).join(placeholders[i]);
  }
  return result;
}

function generateHeadingSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '');
}

/**
 * Pure transformation engine: converts an Obsidian Markdown note into a clean
 * Monograph Astro blog post and extracts all referenced local images.
 */
export function transformObsidianNote(
  rawMarkdown: string,
  options: TransformOptions
): TransformResult {
  const today = options.today || formatToday();
  const imageUrlBase = (options.imageUrlBase || '/images').replace(/\/+$/, '');
  const { frontmatter: rawFm, body: rawBody } = parseNote(rawMarkdown);

  // 1. Resolve title, date, slug, and clean blog frontmatter
  const titleFromFm =
    typeof rawFm.title === 'string' && rawFm.title.trim()
      ? rawFm.title.trim()
      : undefined;
  const title =
    options.overrides?.title?.trim() || titleFromFm || options.fileBasename;

  const date = normalizeDate(rawFm.date, today);

  const rawSlugFromFm =
    typeof rawFm.slug === 'string' && rawFm.slug.trim()
      ? rawFm.slug.trim()
      : undefined;
  const slugSource =
    options.overrides?.slug?.trim() || rawSlugFromFm || options.fileBasename;
  const slug = generateSlug(slugSource, date);

  const descriptionRaw =
    options.overrides?.description !== undefined
      ? options.overrides.description.trim()
      : typeof rawFm.description === 'string'
        ? rawFm.description.trim()
        : '';

  const tags =
    options.overrides?.tags !== undefined
      ? options.overrides.tags.map((t) => t.trim()).filter(Boolean)
      : normalizeTags(rawFm.tags);

  const blogFrontmatter: BlogFrontmatter = {
    title,
    date,
  };

  if (descriptionRaw) {
    blogFrontmatter.description = descriptionRaw;
  }
  if (tags.length > 0) {
    blogFrontmatter.tags = tags;
  }
  if (typeof rawFm.draft === 'boolean' && rawFm.draft) {
    blogFrontmatter.draft = true;
  }
  if (
    typeof rawFm.no === 'number' &&
    Number.isInteger(rawFm.no) &&
    rawFm.no > 0
  ) {
    blogFrontmatter.no = rawFm.no;
  }

  // 2. Protect fenced & inline code blocks before transforming syntax
  const normalizedBody = rawBody.replace(/\r\n/g, '\n');
  const placeholders: string[] = [];
  let working = protectFencedCodeBlocks(normalizedBody, placeholders);
  working = protectInlineCode(working, placeholders);

  // 3. Strip Obsidian comments %% ... %%
  working = working.replace(/%%[\s\S]*?%%/g, '');

  // 4. Track & deduplicate local image assets
  const extractedImages: ExtractedImage[] = [];
  const targetToFilename = new Map<string, string>();
  const usedFilenames = new Set<string>();

  function registerImage(
    originalTarget: string,
    caption?: string
  ): ExtractedImage {
    const existingFilename = targetToFilename.get(originalTarget);
    if (existingFilename) {
      return {
        originalTarget,
        targetFilename: existingFilename,
        publicPath: `${imageUrlBase}/${slug}/${existingFilename}`,
        caption,
      };
    }

    const baseFilename = sanitizeFilename(originalTarget);
    let candidate = baseFilename;
    if (usedFilenames.has(candidate)) {
      const dotIdx = baseFilename.lastIndexOf('.');
      const stem = dotIdx > 0 ? baseFilename.slice(0, dotIdx) : baseFilename;
      const ext = dotIdx > 0 ? baseFilename.slice(dotIdx) : '';
      let counter = 2;
      while (usedFilenames.has(`${stem}-${counter}${ext}`)) {
        counter += 1;
      }
      candidate = `${stem}-${counter}${ext}`;
    }

    usedFilenames.add(candidate);
    targetToFilename.set(originalTarget, candidate);

    const record: ExtractedImage = {
      originalTarget,
      targetFilename: candidate,
      publicPath: `${imageUrlBase}/${slug}/${candidate}`,
      caption,
    };
    extractedImages.push(record);
    return record;
  }

  // 5. Rewrite Obsidian image embeds: ![[photo.png]], ![[photo.png|caption]], ![[photo.png|600]]
  working = working.replace(/!\[\[([^\]]+)\]\]/g, (fullMatch, inner: string) => {
    const segments = inner.split('|').map((s) => s.trim());
    const rawTarget = segments[0];
    if (!rawTarget || !isImagePath(rawTarget)) {
      return fullMatch;
    }

    const extraSegments = segments.slice(1).filter(Boolean);
    const captionParts = extraSegments.filter((part) => !isDimensionToken(part));
    const caption = captionParts.length > 0 ? captionParts.join(' | ') : undefined;
    const alt = caption || getFileStem(rawTarget);

    const img = registerImage(rawTarget, caption);
    if (caption) {
      return `![${escapeMarkdownAlt(alt)}](${img.publicPath} "${escapeMarkdownTitle(caption)}")`;
    }
    return `![${escapeMarkdownAlt(alt)}](${img.publicPath})`;
  });

  // 6. Rewrite standard Markdown local images: ![alt](./assets/photo.png "caption")
  working = working.replace(
    /!\[([^\]]*)\]\((?:<([^>]+)>|([^)\s]+))(?:\s+(?:"([^"]*)"|'([^']*)'))?\)/g,
    (
      fullMatch,
      rawAlt: string,
      bracketUrl: string | undefined,
      plainUrl: string | undefined,
      doubleTitle: string | undefined,
      singleTitle: string | undefined
    ) => {
      const rawUrl = (bracketUrl ?? plainUrl ?? '').trim();
      if (!rawUrl || isRemoteOrPublishedUrl(rawUrl) || !isImagePath(rawUrl)) {
        return fullMatch;
      }

      let decodedTarget = rawUrl;
      try {
        decodedTarget = decodeURIComponent(rawUrl);
      } catch {
        decodedTarget = rawUrl;
      }

      const rawTitle = (doubleTitle ?? singleTitle ?? '').trim();
      const caption = rawTitle || undefined;
      const alt = rawAlt.trim() || caption || getFileStem(decodedTarget);

      const img = registerImage(decodedTarget, caption);
      if (caption) {
        return `![${escapeMarkdownAlt(alt)}](${img.publicPath} "${escapeMarkdownTitle(caption)}")`;
      }
      return `![${escapeMarkdownAlt(alt)}](${img.publicPath})`;
    }
  );

  // 7. Convert WikiLinks: [[Note Name|Alias]], [[Note Name#Section]], [[Note Name]]
  working = working.replace(
    /(?<!!)\[\[([^\]]+)\]\]/g,
    (_fullMatch, inner: string) => {
      const pipeIdx = inner.indexOf('|');
      const rawTarget = (pipeIdx === -1 ? inner : inner.slice(0, pipeIdx)).trim();
      const alias = pipeIdx === -1 ? '' : inner.slice(pipeIdx + 1).trim();

      const hashIdx = rawTarget.indexOf('#');
      const noteName = (hashIdx === -1 ? rawTarget : rawTarget.slice(0, hashIdx)).trim();
      const heading = hashIdx === -1 ? '' : rawTarget.slice(hashIdx + 1).trim();

      const displayText = alias || noteName || heading;
      if (!noteName) {
        return displayText;
      }

      const targetSlug = options.resolveWikiLink?.(noteName);
      if (targetSlug && targetSlug.trim()) {
        const cleanTarget = targetSlug.trim().replace(/^\/+|\/+$/g, '');
        const anchor = heading ? `#${generateHeadingSlug(heading)}` : '';
        return `[${displayText}](/posts/${cleanTarget}${anchor})`;
      }

      return displayText;
    }
  );

  // 8. Restore code blocks verbatim
  working = restorePlaceholders(working, placeholders);

  // Clean excessive blank lines left by removed comments while preserving structure
  const finalBody = working.replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').trimEnd();

  // 9. Serialize clean YAML frontmatter + body
  const yamlBlock = stringifyYaml(blogFrontmatter, {
    lineWidth: 0,
  }).trimEnd();

  const markdown = `---\n${yamlBlock}\n---\n\n${finalBody}\n`;

  return {
    slug,
    frontmatter: blogFrontmatter,
    markdown,
    images: extractedImages,
  };
}
