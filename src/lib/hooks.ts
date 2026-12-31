import { useEffect, useMemo, useState } from 'react';
import { pricingContext, useDB } from '@/store/db';
import type { PricingContext } from './pricing/engine';

/** Whether a media query matches, kept up to date when the window changes. */
export function useMediaQuery(query: string): boolean {
  const [hit, setHit] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setHit(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return hit;
}

/** The tab title of an admin page or a private page. The public pages have theirs in src/data/pages.ts. */
export function useTitle(title?: string) {
  useEffect(() => {
    if (title) document.title = `${title} · Sutar Solutions`;
  }, [title]);
}

/** Price list, estimator settings, areas and coupons, memoised for the pricing engine. */
export function usePricing(): PricingContext {
  const priceItems = useDB((s) => s.priceItems);
  const estimator = useDB((s) => s.estimator);
  const areas = useDB((s) => s.areas);
  const coupons = useDB((s) => s.coupons);
  return useMemo(() => pricingContext({ priceItems, estimator, areas, coupons }), [priceItems, estimator, areas, coupons]);
}
