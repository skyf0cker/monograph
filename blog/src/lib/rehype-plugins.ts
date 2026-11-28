import type { Element, ElementContent, Root, Text } from 'hast';
import { visit } from 'unist-util-visit';

interface ShikiTransformerContext {
  options?: {
    meta?: {
      __raw?: string;
    };
  };
}

/**
 * Shiki transformer that extracts `title="..."` from fenced code block meta
 * and attaches it as `data-title` on the `<pre>` node.
 */
export function codeMetaTransformer() {
  return {
    name: 'monograph-code-meta',
    pre(this: ShikiTransformerContext, node: Element) {
      const raw = this.options?.meta?.__raw;
      if (!raw) return;
      const match = raw.match(/title=(?:"([^"]+)"|'([^']+)'|(\S+))/);
      const title = match?.[1] ?? match?.[2] ?? match?.[3];
      if (title) {
        node.properties = node.properties || {};
        node.properties['data-title'] = title;
      }
    },
  };
}

function getClassList(node: Element): string[] {
  const cls: unknown = node.properties?.className;
  if (Array.isArray(cls)) return cls.map(String);
  if (typeof cls === 'string') return cls.split(/\s+/);
  return [];
}

/**
 * Wraps Shiki `<pre class="astro-code">` blocks in a Swiss editorial container
 * with an uppercase language or filename header.
 */
export function rehypeCodeBlock() {
  return (tree: Root) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'pre' || index === undefined || !parent) return;
      if (
        parent.type === 'element' &&
        getClassList(parent).includes('code-block')
      ) {
        return;
      }

      const classes = getClassList(node);
      if (!classes.includes('astro-code')) return;

      const rawTitle = node.properties?.['data-title'];
      const rawLang = node.properties?.['data-language'];
      const label =
        typeof rawTitle === 'string' && rawTitle.trim()
          ? rawTitle.trim()
          : typeof rawLang === 'string' && rawLang.trim() && rawLang !== 'plaintext'
            ? rawLang.trim().toUpperCase()
            : 'CODE';

      const wrapper: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['code-block'] },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['code-block-header'] },
            children: [
              {
                type: 'element',
                tagName: 'span',
                properties: {},
                children: [{ type: 'text', value: label }],
              },
            ],
          },
          node,
        ],
      };

      parent.children[index] = wrapper;
    });
  };
}

/**
 * Converts standalone `<p><img ... /></p>` paragraphs into `<figure>` blocks.
 * When `title` is present, renders `<figcaption>` with auto-incremented `FIG. 01 — <title>`
 * and optional right-side metadata separated by ` | `.
 */
export function rehypeFigure() {
  return (tree: Root) => {
    let figureIndex = 0;

    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'p' || index === undefined || !parent) return;

      const meaningful = node.children.filter((child) => {
        if (child.type === 'text') return child.value.trim().length > 0;
        return true;
      });

      if (meaningful.length !== 1) return;
      const only = meaningful[0];
      if (only.type !== 'element' || only.tagName !== 'img') return;

      const img = only;
      img.properties = img.properties || {};
      if (!img.properties.loading) img.properties.loading = 'lazy';
      if (!img.properties.decoding) img.properties.decoding = 'async';

      const rawTitle =
        typeof img.properties.title === 'string'
          ? img.properties.title.trim()
          : '';

      const figureChildren: ElementContent[] = [
        {
          type: 'element',
          tagName: 'div',
          properties: { className: ['figure-frame'] },
          children: [img],
        },
      ];

      if (rawTitle) {
        figureIndex += 1;
        const figNum = String(figureIndex).padStart(2, '0');
        const parts = rawTitle.split('|').map((s) => s.trim());
        const mainCaption = parts[0] || rawTitle;
        const metaCaption = parts.length > 1 ? parts.slice(1).join(' | ') : '';

        const captionChildren: ElementContent[] = [
          {
            type: 'element',
            tagName: 'span',
            properties: { className: ['figure-caption-main'] },
            children: [{ type: 'text', value: `FIG. ${figNum} — ${mainCaption}` }],
          },
        ];

        if (metaCaption) {
          captionChildren.push({
            type: 'element',
            tagName: 'span',
            properties: { className: ['figure-caption-meta'] },
            children: [{ type: 'text', value: metaCaption }],
          });
        }

        figureChildren.push({
          type: 'element',
          tagName: 'figcaption',
          properties: { className: ['figure-caption'] },
          children: captionChildren,
        });
      }

      const figure: Element = {
        type: 'element',
        tagName: 'figure',
        properties: { className: ['monograph-figure'] },
        children: figureChildren,
      };

      parent.children[index] = figure;
    });
  };
}

const CALLOUT_LABELS: Record<string, string> = {
  note: 'NOTE',
  info: 'INFO',
  tip: 'TIP',
  warning: 'WARNING',
  danger: 'DANGER',
};

/**
 * Transforms Obsidian-style callout blockquotes (`> [!note]`, `> [!info]`,
 * `> [!tip]`, `> [!warning]`, `> [!danger]`) into styled editorial `<aside>` blocks.
 */
export function rehypeCallout() {
  return (tree: Root) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'blockquote' || index === undefined || !parent) return;

      const firstElemIdx = node.children.findIndex(
        (child): child is Element => child.type === 'element'
      );
      if (firstElemIdx === -1) return;

      const firstElem = node.children[firstElemIdx] as Element;
      if (firstElem.tagName !== 'p' || firstElem.children.length === 0) return;

      const firstChild = firstElem.children[0];
      if (firstChild.type !== 'text') return;

      const newlineIdx = firstChild.value.indexOf('\n');
      const firstLine =
        newlineIdx === -1 ? firstChild.value : firstChild.value.slice(0, newlineIdx);
      const restText =
        newlineIdx === -1 ? '' : firstChild.value.slice(newlineIdx + 1);

      const match = firstLine.match(
        /^\[!(note|info|tip|warning|danger)\](?:[ \t]+(.*))?$/i
      );
      if (!match) return;

      const calloutType = match[1].toLowerCase();
      const customTitle = match[2]?.trim();
      const displayTitle = customTitle || CALLOUT_LABELS[calloutType] || calloutType.toUpperCase();

      // Strip the callout marker from the first paragraph
      const updatedFirstPChildren: ElementContent[] = [...firstElem.children];
      if (restText.length > 0) {
        updatedFirstPChildren[0] = { type: 'text', value: restText } as Text;
      } else {
        updatedFirstPChildren.shift();
        if (
          updatedFirstPChildren[0]?.type === 'element' &&
          updatedFirstPChildren[0].tagName === 'br'
        ) {
          updatedFirstPChildren.shift();
        }
      }

      const bodyChildren: ElementContent[] = [...node.children];
      const hasContentInFirstP = updatedFirstPChildren.some((c) =>
        c.type === 'text' ? c.value.trim().length > 0 : true
      );

      if (hasContentInFirstP) {
        bodyChildren[firstElemIdx] = {
          ...firstElem,
          children: updatedFirstPChildren,
        };
      } else {
        bodyChildren.splice(firstElemIdx, 1);
      }

      const aside: Element = {
        type: 'element',
        tagName: 'aside',
        properties: {
          className: ['callout', `callout-${calloutType}`],
          'data-callout': calloutType,
        },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['callout-title'] },
            children: [
              {
                type: 'element',
                tagName: 'span',
                properties: { className: ['callout-dot'], 'aria-hidden': 'true' },
                children: [],
              },
              {
                type: 'element',
                tagName: 'span',
                properties: {},
                children: [{ type: 'text', value: displayTitle }],
              },
            ],
          },
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['callout-body'] },
            children: bodyChildren,
          },
        ],
      };

      parent.children[index] = aside;
    });
  };
}
