import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { siteConfig } from './src/site.config';
import {
  codeMetaTransformer,
  rehypeCallout,
  rehypeCodeBlock,
  rehypeFigure,
} from './src/lib/rehype-plugins';

export default defineConfig({
  site: siteConfig.url,
  output: 'static',
  integrations: [mdx(), sitemap()],
  vite: {
    // @tailwindcss/vite peer-resolves newer Vite types than Astro 5's bundled Vite 6
    plugins: [tailwindcss() as never],
  },
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      defaultColor: false,
      wrap: false,
      transformers: [codeMetaTransformer()],
    },
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex, rehypeCallout, rehypeFigure, rehypeCodeBlock],
  },
});
