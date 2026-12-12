import type { APIRoute } from 'astro';
import { SITE, pageUpdated } from '../config/site';

// Every .astro page in src/pages becomes a sitemap entry, so new pages are
// picked up automatically. Utility pages are listed last.
const pageFiles = Object.keys(import.meta.glob('./**/*.astro')).filter(
  (file) => !/\/(404|500)\.astro$/.test(file),
);
const LAST = ['/methodology/', '/about/', '/privacy/'];

function toPath(file: string): string {
  const slug = file.replace(/^\.\//, '').replace(/\.astro$/, '');
  return slug === 'index' ? '/' : `/${slug.replace(/\/index$/, '')}/`;
}

export const GET: APIRoute = () => {
  const paths = pageFiles
    .map(toPath)
    .sort((a, b) => {
      const rank = (p: string) => (p === '/' ? -1 : LAST.includes(p) ? 1 : 0);
      return rank(a) - rank(b) || a.localeCompare(b);
    });

  const urls = paths
    .map((p) => `  <url><loc>${SITE.url}${p}</loc><lastmod>${pageUpdated(p)}</lastmod></url>`)
    .join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
