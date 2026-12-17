import { blogPosts } from './blogData.js';
import { projectsList } from './projectsData.js';

export const SITE_URL = 'https://kidiman.com';
export const SUPPORTED_LANGS = ['tr', 'en'];

export const LOCALIZED_SUBPATHS = [
  { path: '', changefreq: 'weekly', priority: '1.0' },
  { path: 'about', changefreq: 'monthly', priority: '0.9' },
  { path: 'projects', changefreq: 'weekly', priority: '0.9' },
  { path: 'blog', changefreq: 'weekly', priority: '0.8', requiresBlogPosts: true },
  { path: 'gallery', changefreq: 'monthly', priority: '0.8' },
  { path: 'badges', changefreq: 'monthly', priority: '0.7' },
  { path: 'contact', changefreq: 'monthly', priority: '0.8' },
];

export const STANDALONE_ROUTES = [
  { route: '/links', changefreq: 'weekly', priority: '0.9' },
];

/**
 * Returns every route path to pre-render into static HTML at build time,
 * including all localized project case-study pages (/{lang}/projects/:id).
 */
export function getPrerenderRoutes() {
  const routes = [];

  for (const lang of SUPPORTED_LANGS) {
    for (const entry of LOCALIZED_SUBPATHS) {
      const route = entry.path ? `/${lang}/${entry.path}` : `/${lang}`;
      routes.push(route);
    }
    for (const project of projectsList) {
      routes.push(`/${lang}/projects/${project.id}`);
    }
  }

  for (const item of STANDALONE_ROUTES) {
    routes.push(item.route);
  }

  return routes;
}

/**
 * Generates XML sitemap from the route manifest (including project case-study pages).
 */
export function generateSitemapXml(lastmod = new Date().toISOString().slice(0, 10)) {
  const urlBlocks = [];

  const pushLocalizedPair = (subPath, changefreq, priority) => {
    const suffix = subPath ? `/${subPath}` : '';
    const trHref = `${SITE_URL}/tr${suffix}`;
    const enHref = `${SITE_URL}/en${suffix}`;

    for (const lang of SUPPORTED_LANGS) {
      const loc = `${SITE_URL}/${lang}${suffix}`;
      urlBlocks.push(
        [
          '  <url>',
          `    <loc>${loc}</loc>`,
          `    <xhtml:link rel="alternate" hreflang="tr" href="${trHref}" />`,
          `    <xhtml:link rel="alternate" hreflang="en" href="${enHref}" />`,
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${trHref}" />`,
          `    <lastmod>${lastmod}</lastmod>`,
          `    <changefreq>${changefreq}</changefreq>`,
          `    <priority>${priority}</priority>`,
          '  </url>',
        ].join('\n')
      );
    }
  };

  for (const entry of LOCALIZED_SUBPATHS) {
    if (entry.requiresBlogPosts && blogPosts.length === 0) {
      continue;
    }
    pushLocalizedPair(entry.path, entry.changefreq, entry.priority);
  }

  for (const project of projectsList) {
    pushLocalizedPair(
      `projects/${project.id}`,
      'monthly',
      project.featured ? '0.85' : '0.75'
    );
  }

  for (const item of STANDALONE_ROUTES) {
    urlBlocks.push(
      [
        '  <url>',
        `    <loc>${SITE_URL}${item.route}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${item.changefreq}</changefreq>`,
        `    <priority>${item.priority}</priority>`,
        '  </url>',
      ].join('\n')
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    '',
    urlBlocks.join('\n\n'),
    '',
    '</urlset>',
    '',
  ].join('\n');
}
