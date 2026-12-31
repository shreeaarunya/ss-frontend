import { useState, type ReactNode } from 'react';
import type { MediaRef } from '@/types';
import { useMedia } from '@/lib/media';
import { srcSetOf } from '@/data/photos';
import { cn } from '@/lib/utils';

function FadeImg({ url, alt, eager, sizes, className }: { url: string; alt: string; eager?: boolean; sizes: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  const srcSet = srcSetOf(url);
  return (
    <img
      srcSet={srcSet}
      sizes={srcSet && sizes}
      src={url}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      draggable={false}
      onLoad={() => setLoaded(true)}
      // The first photo of a page is not faded in: it should be there as early as possible.
      className={cn('h-full w-full object-cover', !eager && 'transition-opacity duration-500', !eager && !loaded && 'opacity-0', className)}
    />
  );
}

/** True when the caller already positions the element (absolute or fixed). */
const positioned = (className?: string) => (className ?? '').split(' ').some((c) => c === 'absolute' || c === 'fixed');

/**
 * A photo from the media library (or any URL). Shows `fallback` when there is no photo,
 * so pages look finished before the owner uploads anything. `sizes` tells the browser how wide
 * the photo is shown, so a phone downloads a small version.
 */
export function Media({ src, alt, className, imgClassName, fallback, eager, sizes = '100vw' }: { src?: MediaRef; alt: string; className?: string; imgClassName?: string; fallback?: ReactNode; eager?: boolean; sizes?: string }) {
  const m = useMedia(src);
  if (m.status === 'empty' || m.status === 'missing') return <>{fallback ?? null}</>;
  return (
    <div className={cn(positioned(className) ? '' : 'relative', 'overflow-hidden bg-ink-900/[0.06]', className)}>
      {m.url && <FadeImg key={m.url} url={m.url} alt={alt} eager={eager} sizes={sizes} className={imgClassName} />}
    </div>
  );
}
