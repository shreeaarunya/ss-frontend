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
        <div className="p-7 sm:p-12 lg:p-14">
          <p className="eyebrow">CCTV package builder</p>
          <h2 className="title-2 mt-5 text-ink-950">Build your own <em className="accent">CCTV system.</em></h2>
          <p className="lede mt-4 max-w-xl text-ink-500">Pick the cameras and the recorder. Every connector, junction box and metre of cable is worked out for you, with its price.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {SYSTEMS.map((s) => (
              <Link key={s.id} to={`/cctv-builder?system=${s.id}`} className="group rounded-3xl bg-mist-50 p-5 ring-1 ring-ink-900/[0.07] transition hover:bg-white hover:shadow-soft hover:ring-flame-400">
                <span className="flex items-center justify-between gap-3">
                  <span className="text-[18px] font-semibold tracking-[-0.025em] text-ink-950">{s.name}</span>
                  <ArrowRight className="h-4 w-4 text-flame-600 transition group-hover:translate-x-1" />
                </span>
                <span className="mt-0.5 block text-[14px] text-ink-500">{s.text}</span>
                <span className="mt-5 block text-[26px] font-semibold leading-none tracking-[-0.045em] text-ink-950 tabular-nums">{formatINR(price[s.id])}</span>
                <span className="mt-1.5 block text-[13px] text-ink-500">4 cameras, installed, with GST</span>
              </Link>
            ))}
          </div>
          <ButtonLink to="/cctv-builder" variant="accent" size="lg" className="mt-8" iconRight={<ArrowRight className="h-4 w-4" />}>Start building</ButtonLink>
        </div>
        <div className="relative min-h-[320px] lg:min-h-0">
          <Media src={image} alt={`${owner} at work on site`} className="absolute inset-0 h-full w-full" imgClassName="object-[50%_30%]" />
        </div>
      </div>
    </Reveal>
  );
}
