import { describe, expect, it } from 'vitest';
import {
  generateSlug,
  hasNonAscii,
  isValidSlug,
  sanitizeFilename,
} from '../src/slug';

describe('slug utilities', () => {
  it('generates clean kebab-case slugs from English and mixed titles', () => {
    expect(generateSlug('Hello World! 2026')).toBe('hello-world-2026');
    expect(generateSlug('Café & Résumé — Notes')).toBe('cafe-resume-notes');
    expect(generateSlug('  --Multiple___Spaces--  ')).toBe('multiple-spaces');
  });

  it('generates deterministic fallback slugs for pure non-ASCII titles', () => {
    const a = generateSlug('向北过冬与器物的质感', '2026-11-28');
    const b = generateSlug('向北过冬与器物的质感', '2026-11-28');
    const c = generateSlug('为什么暗色模式不该是纯黑', '2026-11-28');

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^post-2026-11-28-[a-z0-9]{6}$/);
    expect(isValidSlug(a)).toBe(true);
  });

  it('detects non-ASCII characters accurately', () => {
    expect(hasNonAscii('winter-north')).toBe(false);
    expect(hasNonAscii('Hello World 123')).toBe(false);
    expect(hasNonAscii('向北过冬')).toBe(true);
    expect(hasNonAscii('Monograph — 笔记')).toBe(true);
  });

  it('validates strict URL-safe slugs', () => {
    expect(isValidSlug('winter-north')).toBe(true);
    expect(isValidSlug('post-001')).toBe(true);
    expect(isValidSlug('Invalid_Slug')).toBe(false);
    expect(isValidSlug('中文')).toBe(false);
    expect(isValidSlug('')).toBe(false);
  });

  it('sanitizes image filenames while preserving extension', () => {
    expect(sanitizeFilename('assets/My Photo 01.PNG')).toBe('my-photo-01.png');
    expect(sanitizeFilename('./sub/dir/diagram.svg')).toBe('diagram.svg');
    const chinese = sanitizeFilename('插图/冬日雪景.jpg');
    expect(chinese).toMatch(/^img-[a-z0-9]{6}\.jpg$/);
  });
});
