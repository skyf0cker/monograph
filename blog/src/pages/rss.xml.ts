import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { siteConfig } from '../site.config';
import { getPublishedPosts } from '../lib/posts';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();

  return rss({
    title: `${siteConfig.title} / ${siteConfig.subtitle}`,
    description: siteConfig.description,
    site: context.site ?? siteConfig.url,
    items: posts.map((post) => ({
      title: post.entry.data.title,
      pubDate: post.entry.data.date,
      description: post.entry.data.description ?? '',
      link: `/posts/${post.slug}/`,
      categories: post.entry.data.tags,
    })),
    customData: `<language>${siteConfig.locale}</language>`,
  });
}
