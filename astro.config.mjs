// @ts-check
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import tailwindcss from '@tailwindcss/vite';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';
import { site } from './src/config/site.ts';
import { astrowindCompatConfig } from './src/integrations/astrowind-compat.mjs';
import { publicationVideoPlugin } from './src/lib/publication-video.mjs';
import { publicationSearchTextPlugin } from './src/lib/publication-search-text.mjs';

const astrowindSource = fileURLToPath(new URL('./vendor/astrowind/src', import.meta.url));

export default defineConfig({
  site: process.env.SITE_URL ?? site.url,
  output: 'static',
  markdown: { processor: satteri({ hastPlugins: [publicationVideoPlugin, publicationSearchTextPlugin] }) },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
  integrations: [
    mdx(),
    sitemap(),
    icon({
      include: {
        tabler: ['*'],
        'flat-color-icons': ['*'],
      },
    }),
    tina(),
  ],
  image: {
    responsiveStyles: true,
  },
  vite: {
    // Tina's local Markdown saves may truncate and then rewrite a file.
    // Astro's content loader shares Vite's watcher; wait for stable writes
    // before notifying it, rather than parsing incomplete frontmatter.
    server: {
      watch: { awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 50 } },
    },
    resolve: {
      alias: {
        '~': astrowindSource,
      },
    },
    plugins: [astrowindCompatConfig(), tailwindcss(), tinaAdminDevRedirect()],
  },
});
