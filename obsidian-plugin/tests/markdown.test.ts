import { describe, expect, it } from 'vitest';
import { parseNote, transformObsidianNote } from '../src/markdown';

describe('transformObsidianNote', () => {
  it('fills default title & date and strips Obsidian-private frontmatter fields', () => {
    const note = `---
slug: custom-slug
tags:
  - 随笔
  - 设计
published: true
publishedAt: 2026-11-20T10:00:00.000Z
cssclasses:
  - wide-page
aliases:
  - 旧标题
no: 7
---

正文内容。`;

    const result = transformObsidianNote(note, {
      fileBasename: '我的笔记',
      today: '2026-11-28',
    });

    expect(result.slug).toBe('custom-slug');
    expect(result.frontmatter).toEqual({
      title: '我的笔记',
      date: '2026-11-28',
      tags: ['随笔', '设计'],
      no: 7,
    });

    const reparsed = parseNote(result.markdown);
    expect(reparsed.frontmatter).toEqual({
      title: '我的笔记',
      date: '2026-11-28',
      tags: ['随笔', '设计'],
      no: 7,
    });
    expect(reparsed.frontmatter.published).toBeUndefined();
    expect(reparsed.frontmatter.publishedAt).toBeUndefined();
    expect(reparsed.frontmatter.slug).toBeUndefined();
    expect(reparsed.frontmatter.cssclasses).toBeUndefined();
    expect(reparsed.frontmatter.aliases).toBeUndefined();
  });

  it('handles Obsidian image embeds with smart caption vs width detection', () => {
    const note = `---
title: Winter North
slug: winter-north
date: 2026-11-28
---

![[photo.png]]

![[landscape.jpg|向北 4450 公里]]

![[diagram.webp|600]]

![[retina.png|800x600]]

![[snow.png|冬日雪景|640]]`;

    const result = transformObsidianNote(note, { fileBasename: 'Winter North' });

    expect(result.images).toHaveLength(5);
    expect(result.markdown).toContain('![photo](/images/winter-north/photo.png)');
    expect(result.markdown).not.toContain('photo.png ""');

    expect(result.markdown).toContain(
      '![向北 4450 公里](/images/winter-north/landscape.jpg "向北 4450 公里")'
    );

    expect(result.markdown).toContain('![diagram](/images/winter-north/diagram.webp)');
    expect(result.markdown).not.toContain('"600"');

    expect(result.markdown).toContain('![retina](/images/winter-north/retina.png)');
    expect(result.markdown).not.toContain('"800x600"');

    expect(result.markdown).toContain(
      '![冬日雪景](/images/winter-north/snow.png "冬日雪景")'
    );
  });

  it('rewrites standard Markdown local images, preserves remote images, and deduplicates filename collisions', () => {
    const note = `---
slug: assets-demo
date: 2026-11-28
---

![局部图](./assets/photo.png "图注一")

![另一目录同名图](./other/photo.png)

![远程图](https://example.com/remote.png "Remote")

![已发布图](/images/existing/pic.png)`;

    const result = transformObsidianNote(note, { fileBasename: 'Assets Demo' });

    expect(result.images).toHaveLength(2);
    expect(result.images[0]).toMatchObject({
      originalTarget: './assets/photo.png',
      targetFilename: 'photo.png',
    });
    expect(result.images[1]).toMatchObject({
      originalTarget: './other/photo.png',
      targetFilename: 'photo-2.png',
    });

    expect(result.markdown).toContain(
      '![局部图](/images/assets-demo/photo.png "图注一")'
    );
    expect(result.markdown).toContain(
      '![另一目录同名图](/images/assets-demo/photo-2.png)'
    );
    expect(result.markdown).toContain(
      '![远程图](https://example.com/remote.png "Remote")'
    );
    expect(result.markdown).toContain('![已发布图](/images/existing/pic.png)');
  });

  it('converts WikiLinks to blog links when resolved and to plain text when unpublished', () => {
    const note = `---
slug: wikilink-test
date: 2026-11-28
---

参考 [[暗色模式随笔|这篇暗色排版笔记]] 与 [[暗色模式随笔#光晕效应]]，以及尚未公开的 [[私人草稿|私密想法]] 和 [[未发布笔记]]。`;

    const result = transformObsidianNote(note, {
      fileBasename: 'WikiLink Test',
      resolveWikiLink: (name) =>
        name === '暗色模式随笔' ? 'why-dark-mode-is-not-pure-black' : null,
    });

    expect(result.markdown).toContain(
      '[这篇暗色排版笔记](/posts/why-dark-mode-is-not-pure-black)'
    );
    expect(result.markdown).toContain(
      '[暗色模式随笔](/posts/why-dark-mode-is-not-pure-black#光晕效应)'
    );
    expect(result.markdown).toContain('私密想法');
    expect(result.markdown).toContain('未发布笔记');
    expect(result.markdown).not.toContain('[[');
    expect(result.markdown).not.toContain(']]');
  });

  it('strips Obsidian comments while protecting fenced code blocks and inline code', () => {
    const note = `---
slug: code-protection
date: 2026-11-28
---

正常段落 %% 这里是私有注释，不该出现 %% 继续正文。

%%
多行私有注释
包含 ![[hidden.png]] 与 [[Secret]]
%%

行内代码保留 \`![[inline.png]]\`、\`[[InlineNote]]\` 和 \`%%keep%%\`。

\`\`\`markdown
![[code-block.png|不要改写]]
[[CodeWikiLink|不要改写]]
%% 代码块中的注释必须保留 %%
\`\`\`

~~~ts
const example = "![[tilde-fence.png]] [[KeepMe]]";
~~~`;

    const result = transformObsidianNote(note, {
      fileBasename: 'Code Protection',
    });

    expect(result.images).toHaveLength(0);
    expect(result.markdown).not.toContain('这里是私有注释');
    expect(result.markdown).not.toContain('多行私有注释');
    expect(result.markdown).not.toContain('hidden.png');

    // Inline code preserved verbatim
    expect(result.markdown).toContain('`![[inline.png]]`');
    expect(result.markdown).toContain('`[[InlineNote]]`');
    expect(result.markdown).toContain('`%%keep%%`');

    // Fenced code blocks preserved verbatim
    expect(result.markdown).toContain('![[code-block.png|不要改写]]');
    expect(result.markdown).toContain('[[CodeWikiLink|不要改写]]');
    expect(result.markdown).toContain('%% 代码块中的注释必须保留 %%');
    expect(result.markdown).toContain('const example = "![[tilde-fence.png]] [[KeepMe]]";');
  });

  it('preserves Callouts, LaTeX math, GFM tables, and footnotes intact', () => {
    const note = `---
slug: rich-syntax
date: 2026-11-28
---

> [!note] 排版提示
> 保持 $E = mc^2$ 与行间公式完整[^1]。

$$
\\int_0^1 x^2 \\, dx = \\frac{1}{3}
$$

| Token | Value |
| --- | --- |
| Accent | \`#73BBDD\` |

[^1]: 这是一条脚注。`;

    const result = transformObsidianNote(note, { fileBasename: 'Rich Syntax' });

    expect(result.markdown).toContain('> [!note] 排版提示');
    expect(result.markdown).toContain('$E = mc^2$');
    expect(result.markdown).toContain('\\int_0^1 x^2 \\, dx = \\frac{1}{3}');
    expect(result.markdown).toContain('| Accent | `#73BBDD` |');
    expect(result.markdown).toContain('[^1]: 这是一条脚注。');
  });

  it('applies PublishModal overrides for slug, title, description, and tags', () => {
    const note = `没有 frontmatter 的中文笔记正文。`;

    const result = transformObsidianNote(note, {
      fileBasename: '冬日漫游',
      today: '2026-11-28',
      overrides: {
        slug: 'winter-walk',
        title: '冬日漫游笔记',
        description: '一段关于雪后散步的记录。',
        tags: ['随笔', '旅行'],
      },
    });

    expect(result.slug).toBe('winter-walk');
    expect(result.frontmatter).toEqual({
      title: '冬日漫游笔记',
      date: '2026-11-28',
      description: '一段关于雪后散步的记录。',
      tags: ['随笔', '旅行'],
    });
  });
});
