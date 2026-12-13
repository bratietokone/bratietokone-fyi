// @ts-check
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import tailwindcss from '@tailwindcss/vite';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';
import { astrowindCompatConfig } from './src/integrations/astrowind-compat.mjs';

const astrowindSource = fileURLToPath(new URL('./vendor/astrowind/src', import.meta.url));

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://bratietokone.fyi',
  output: 'static',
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
    resolve: {
      alias: {
        '~': astrowindSource,
      },
    },
    plugins: [astrowindCompatConfig(), tailwindcss(), tinaAdminDevRedirect()],
  },
});
