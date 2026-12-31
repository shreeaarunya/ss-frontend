// Vite plugin: writes one HTML file per page (estimate/index.html, services/cctv/index.html, …), so
// search engines and link previews (WhatsApp, Google) get the right title, text and picture without
// running the app, and each page's own file starts loading at once. Also writes sitemap.xml,
// robots.txt and 404.html. The pages are listed in src/data/pages.ts; vercel.json sends private
// links, invitations and admin addresses to their file.
import type { Plugin } from 'vite';
import { BUSINESS, HIDDEN_PAGES, NOT_FOUND, PAGES, type PageInfo } from './src/data/pages.ts';

const MARKER = /<!-- page-tags -->[\s\S]*?<!-- \/page-tags -->/;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The address of the live website: VITE_SITE_URL if set, or else the one Vercel gives us. */
function siteAddress(fromEnv?: string): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (fromEnv || (vercel ? `https://${vercel}` : 'https://ss-frontend-xi.vercel.app')).replace(/\/+$/, '');
}

export function pages(): Plugin {
  let site = '';
  let api = '';
  return {
    name: 'sutar-pages',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      site = siteAddress(config.env.VITE_SITE_URL);
      api = String(config.env.VITE_API_URL ?? '').replace(/\/+$/, '');
    },
    generateBundle(_options, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') throw new Error('vite-pages: index.html is not in the build');
      const template = String(index.source);
      if (!MARKER.test(template)) throw new Error('vite-pages: the page-tags block is missing from index.html');

      const files = Object.values(bundle);
      const chunkOf = (file: string) => files.find((f) => f.type === 'chunk' && f.facadeModuleId?.replace(/\\/g, '/').endsWith(`/src/pages/${file}.tsx`));
      const font = (name: string) => files.find((f) => f.type === 'asset' && f.fileName.includes(name) && f.fileName.endsWith('.woff2'))?.fileName;
      const fonts = [font('inter-latin-wght-normal'), font('instrument-serif-latin-400-italic')].filter(Boolean);

      /** The page's own file and what it imports, without the files every page loads anyway. */
      const ownFiles = (file: string): string[] => {
        const out = new Set<string>();
        const add = (name: string) => {
          if (out.has(name) || template.includes(name)) return;
          out.add(name);
          const f = bundle[name];
          if (f?.type === 'chunk') f.imports.forEach(add);
        };
        const chunk = file ? chunkOf(file) : undefined;
        if (chunk) add(chunk.fileName);
        return [...out];
      };

      const html = (p: PageInfo, opts: { hidden?: boolean; manifest?: string } = {}) => {
        const publicPage = p.path !== '/admin';
        const url = site + p.path;
        const tags = [
          `<title>${esc(p.title)}</title>`,
          `<meta name="description" content="${esc(p.description)}" />`,
          opts.hidden ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
          `<link rel="manifest" href="${opts.manifest ?? '/site.webmanifest'}" />`,
          `<meta name="apple-mobile-web-app-title" content="${publicPage ? 'Sutar Solutions' : 'Sutar Admin'}" />`,
          `<link rel="apple-touch-icon" href="${publicPage ? '/apple-touch-icon.png' : '/icon-admin-192.png'}" />`,
          '<meta property="og:type" content="website" />',
          '<meta property="og:site_name" content="Sutar Solutions" />',
          '<meta property="og:locale" content="en_IN" />',
          `<meta property="og:title" content="${esc(p.title)}" />`,
          `<meta property="og:description" content="${esc(p.description)}" />`,
          ...(opts.hidden ? [] : [`<meta property="og:url" content="${url}" />`]),
          `<meta property="og:image" content="${site}/og-image.jpg" />`,
          '<meta property="og:image:width" content="1200" />',
          '<meta property="og:image:height" content="630" />',
          '<meta property="og:image:alt" content="Sutar Solutions: electrical, CCTV and security work across Goa" />',
          '<meta name="twitter:card" content="summary_large_image" />',
          ...fonts.map((f) => `<link rel="preload" as="font" type="font/woff2" href="/${f}" crossorigin />`),
          ...ownFiles(p.file).map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`),
          ...(api ? [`<link rel="preconnect" href="${esc(new URL(api).origin)}" crossorigin />`] : []),
          // The website texts and prices: fetched while the app itself is still loading.
          ...(api && publicPage ? [`<link rel="preload" as="fetch" href="${esc(api)}/api/public/site" crossorigin />`] : []),
          ...(p.path === '/' ? [`<script type="application/ld+json">${JSON.stringify({ ...BUSINESS, url: `${site}/`, logo: `${site}/icon-512.png`, image: `${site}/og-image.jpg` }).replace(/</g, '\\u003c')}</script>`] : []),
        ];
        return template.replace(MARKER, () => tags.join('\n    '));
      };

      const today = new Date().toISOString().slice(0, 10);
      index.source = html(PAGES[0]);
      const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source });
      for (const p of PAGES.slice(1)) emit(`${p.path.slice(1)}/index.html`, html(p));
      for (const p of HIDDEN_PAGES) emit(`${p.path.slice(1)}/index.html`, html(p, { hidden: true, manifest: p.manifest }));
      emit('404.html', html(NOT_FOUND, { hidden: true }));
      emit('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
      emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map((p) => `  <url><loc>${site}${p.path}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
    },
  };
}
