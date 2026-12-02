import { useState, type ReactNode } from 'react';
import type { MediaRef } from '@/types';
import { useMedia } from '@/lib/media';
import { cn } from '@/lib/utils';

function FadeImg({ url, alt, eager, className }: { url: string; alt: string; eager?: boolean; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      src={url}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onLoad={() => setLoaded(true)}
      className={cn('h-full w-full object-cover transition-opacity duration-700', loaded ? 'opacity-100' : 'opacity-0', className)}
    />
  );
}

/** True when the caller already positions the element (absolute or fixed). */
const positioned = (className?: string) => (className ?? '').split(' ').some((c) => c === 'absolute' || c === 'fixed');

/**
 * A photo from the media library (or any URL). Shows `fallback` when there is no photo,
 * so pages look finished before the owner uploads anything.
 */
export function Media({ src, alt, className, imgClassName, fallback, eager }: { src?: MediaRef; alt: string; className?: string; imgClassName?: string; fallback?: ReactNode; eager?: boolean }) {
  const m = useMedia(src);
  if (m.status === 'empty' || m.status === 'missing') return <>{fallback ?? null}</>;
  return (
    <div className={cn(positioned(className) ? '' : 'relative', 'overflow-hidden bg-ink-900/[0.04]', className)}>
      {m.url && <FadeImg key={m.url} url={m.url} alt={alt} eager={eager} className={imgClassName} />}
    </div>
  );
}
