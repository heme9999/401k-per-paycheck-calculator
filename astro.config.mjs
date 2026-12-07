import { defineConfig } from 'astro/config';

// Production origin. Change this one line when moving to a custom domain:
// canonical tags, robots.txt, sitemap.xml and schema URLs all derive from it.
const SITE_URL = 'https://401k-per-paycheck-calculator.pages.dev';

export default defineConfig({
  output: 'static',
  site: SITE_URL,
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
});
