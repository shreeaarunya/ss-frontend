import { useEffect, useMemo } from 'react';
import { pricingContext, useDB } from '@/store/db';
import type { PricingContext } from './pricing/engine';

export function useTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} · Sutar Solutions` : 'Sutar Solutions · Electrical, CCTV and Security Solutions in Goa';
    return () => {
      document.title = prev;
    };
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
