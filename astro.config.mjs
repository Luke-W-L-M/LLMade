// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { resolveSiteUrl } from './src/lib/site-url.ts';

export default defineConfig({
  devToolbar: { enabled: false },
  site: resolveSiteUrl(process.env),
  vite: { plugins: [tailwindcss()] },
});
