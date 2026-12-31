import { useRef, type ReactNode } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import type { MediaRef } from '@/types';
import { useMediaQuery } from '@/lib/hooks';
import { Media } from '@/components/ui/Media';
import { ButtonA, ButtonLink } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SoftBackdrop } from '@/components/brand/Art';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The top of the main pages. On phones and tablets the photo carries the headline, with the text and
 * the buttons right under it. On wide screens the text and the photo sit side by side.
 */
export function PhotoHero({ eyebrow, title, accent, text, image, alt, fallback, crop, children, floats }: {
  eyebrow: string;
  title: string;
  accent?: string;
  text?: string;
  image?: MediaRef;
  alt: string;
  fallback?: ReactNode;
  /** Which part of the photo to keep in view on phones and tablets. */
  crop?: string;
  children?: ReactNode;
  /** Small cards around the photo, on wide screens only. */
  floats?: ReactNode;
}) {
  const wide = useMediaQuery('(min-width: 1024px)');
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const photo = (
    <Media src={image} alt={alt} eager sizes={wide ? '540px' : '100vw'} className="absolute inset-0 h-full w-full" imgClassName={wide ? 'animate-ken-burns' : crop} fallback={fallback} />
  );
  return (
    <section ref={ref} className="relative overflow-hidden">
      <SoftBackdrop />
      <div className="container-wide relative pb-10 pt-1 sm:pb-14 sm:pt-3 lg:grid lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12 lg:pb-24 lg:pt-14">
        <div>
          <div className="relative -mx-2 flex h-[clamp(300px,52svh,560px)] flex-col justify-end overflow-hidden rounded-[30px] bg-ink-900 p-5 pb-6 shadow-lift sm:mx-0 sm:rounded-[36px] sm:p-10 lg:block lg:h-auto lg:overflow-visible lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
            {!wide && (
              <>
                {photo}
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 via-45% to-ink-950/15" />
              </>
            )}
            <motion.p
              className="absolute left-4 top-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-ink-950/40 px-3.5 py-1.5 text-[13px] font-medium text-white ring-1 ring-inset ring-white/20 backdrop-blur-md before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-flame-400 before:content-[''] sm:left-8 sm:top-8 lg:static lg:border lg:border-ink-900/10 lg:bg-white/70 lg:px-3 lg:py-1 lg:text-ink-700 lg:ring-0 lg:before:bg-flame-500"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            >
              <span className="truncate">{eyebrow}</span>
            </motion.p>
            <h1 className="title-xl relative text-white lg:mt-6 lg:text-ink-950">
              <motion.span className="block" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>{title}</motion.span>
              {accent && <motion.em className="accent block !text-flame-300 lg:!text-flame-600" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.12, ease: EASE }}>{accent}</motion.em>}
            </h1>
          </div>
          {text && <p className="mt-5 text-[16px] leading-[1.55] text-ink-600 sm:text-[18px] lg:mt-7 lg:max-w-xl lg:text-[clamp(1.06rem,1.35vw,1.25rem)] lg:leading-[1.6]">{text}</p>}
          {children}
        </div>

        {wide && (
          <div className="relative ml-auto w-full max-w-[540px]">
            <motion.div style={{ y: imgY }} className="relative aspect-[4/5] overflow-hidden rounded-[40px] bg-ink-900 shadow-lift">
              {photo}
              <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink-950/50 to-transparent" />
            </motion.div>
            {floats}
          </div>
        )}
      </div>
    </section>
  );
}

/** The price button, with WhatsApp next to it: a round button on phones, a labelled one on wider screens. */
export function HeroButtons({ price, to = '/estimate', whatsapp, label = 'WhatsApp us' }: { price: string; to?: string; whatsapp: string; label?: string }) {
  return (
    <div className="mt-5 flex gap-2.5 sm:gap-3 lg:mt-9">
      <ButtonLink to={to} variant="accent" size="xl" className="min-w-0 flex-1 !px-4 sm:flex-none sm:!px-8" iconRight={<ArrowRight className="h-4 w-4 shrink-0 transition group-hover/btn:translate-x-0.5" />}>{price}</ButtonLink>
      <ButtonA href={whatsapp} variant="outline" size="xl" aria-label={label} className="w-14 shrink-0 !px-0 sm:w-auto sm:!px-8" icon={<WhatsAppIcon className="h-6 w-6 text-[#15803d] sm:h-[18px] sm:w-[18px]" />}>
        <span className="hidden sm:inline">{label}</span>
      </ButtonA>
    </div>
  );
}
