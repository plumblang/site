import type { APIRoute } from 'astro';
import { docHref, guides } from '../config/docs';
import { SITE } from '../config/site';

export const GET: APIRoute = async () => {
  const paths = [
    '/',
    '/download',
    ...(await guides()).flatMap(({ docs, catalog, prefix, version }) => [
      ...docs.map((doc) => docHref(doc.id, version)),
      ...catalog.domains.map((domain) => `${prefix}/std/${domain.id}`),
    ]),
  ];
  const urls = paths
    .map((p) => `  <url>\n    <loc>${new URL(p, SITE.url).href}</loc>\n  </url>`)
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
