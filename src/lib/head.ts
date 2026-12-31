import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useDB } from '@/store/db';
import { PAGES } from '@/data/pages';

/**
 * Keeps the tab title, description and canonical address right while visitors move between pages.
 * The first page already has them in its HTML file. Pages that are not in the list (private links,
 * unknown addresses) set their own title with useTitle.
 */
export function usePageInfo() {
  const pathname = useLocation().pathname.replace(/(.)\/$/, '$1');
  const seo = useDB((s) => s.site.seo);
  useEffect(() => {
    const page = PAGES.find((p) => p.path === pathname);
    if (!page) return;
    const own = pathname === '/' ? seo : undefined;
    document.title = own?.title.trim() || page.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', own?.description.trim() || page.description);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(pathname, canonical.href).href;
  }, [pathname, seo]);
}
