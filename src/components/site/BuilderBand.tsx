import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { CctvSystem } from '@/types';
import { estimate } from '@/lib/pricing/engine';
import { defaultInput } from '@/lib/pricing/defaults';
import { defaultKit } from '@/lib/pricing/kit';
import { usePricing } from '@/lib/hooks';
import { useDB } from '@/store/db';
import { formatINR } from '@/lib/utils';
import { ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { Reveal } from './SiteBits';

const SYSTEMS: { id: CctvSystem; name: string; text: string }[] = [
  { id: 'analog', name: 'Analog system', text: 'DVR, 2 to 6 MP' },
  { id: 'ip', name: 'IP system', text: 'NVR, 2 to 8 MP' },
];

/** Invites visitors into the CCTV package builder, with a live price for each system. */
export function BuilderBand({ image }: { image: string }) {
  const ctx = usePricing();
  const owner = useDB((s) => s.settings.ownerName);
  const price = useMemo(() => {
    const total = (system: CctvSystem) => {
      const input = defaultInput('cctv');
      return estimate({ ...input, property: { ...input.property, area: '' }, kit: defaultKit(system) }, ctx).total;
    };
    return { analog: total('analog'), ip: total('ip') };
  }, [ctx]);
  return (
    <Reveal>
      <div className="card grid overflow-hidden lg:grid-cols-[1.15fr_0.85fr]">
        <div className="p-5 pt-6 sm:p-12 lg:p-14">
          <p className="eyebrow">CCTV package builder</p>
          <h2 className="title-2 mt-4 text-ink-950 sm:mt-5">Build your own <em className="accent">CCTV system.</em></h2>
          <p className="lede mt-3 max-w-xl text-ink-500 sm:mt-4">Pick the cameras and the recorder. Every connector, junction box and metre of cable is worked out for you, with its price.</p>
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-8 sm:gap-3">
            {SYSTEMS.map((s) => (
              <Link key={s.id} to={`/cctv-builder?system=${s.id}`} className="group rounded-[20px] bg-mist-50 p-4 ring-1 ring-ink-900/[0.07] transition hover:bg-white hover:shadow-soft hover:ring-flame-400 sm:rounded-3xl sm:p-5">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[17px] font-semibold tracking-[-0.025em] text-ink-950 sm:text-[18px]">{s.name}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-flame-600 transition group-hover:translate-x-1" />
                </span>
                <span className="mt-0.5 block text-[14px] text-ink-500">{s.text}</span>
                <span className="mt-4 block text-[23px] font-semibold leading-none tracking-[-0.045em] text-ink-950 tabular-nums sm:mt-5 sm:text-[26px]">{formatINR(price[s.id])}</span>
                <span className="mt-1.5 block text-[13px] leading-snug text-ink-500">4 cameras, installed, with GST</span>
              </Link>
            ))}
          </div>
          <ButtonLink to="/cctv-builder" variant="accent" size="lg" className="mt-5 w-full sm:mt-8 sm:w-auto" iconRight={<ArrowRight className="h-4 w-4" />}>Start building</ButtonLink>
        </div>
        <div className="relative -order-1 aspect-[16/11] sm:aspect-[16/9] lg:order-none lg:aspect-auto">
          <Media src={image} alt={`${owner} at work on site`} sizes="(min-width: 1024px) 45vw, 100vw" className="absolute inset-0 h-full w-full" imgClassName="object-[50%_34%]" />
        </div>
      </div>
    </Reveal>
  );
}
