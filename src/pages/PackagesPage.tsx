import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Copy, ShieldCheck } from 'lucide-react';
import { describeProgram } from '@/lib/referrals';
import type { ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { cn, copyText, formatINR, waLink } from '@/lib/utils';
import { SERVICE_NAMES } from '@/lib/pricing/defaults';
import { AMC_PLANS } from '@/data/content';
import { ButtonA } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { PromoBanner, useLivePromos } from '@/components/site/Promo';
import { BuilderBand } from '@/components/site/BuilderBand';
import { WORK } from '@/data/photos';
import { CtaBand, PackageCard, PageHero, Reveal } from '@/components/site/SiteBits';

const FILTERS: ('all' | ServiceId)[] = ['all', 'cctv', 'electrical', 'security'];

export default function PackagesPage() {
  useTitle('Offers and packages');
  const packages = useDB((s) => s.packages);
  const coupons = useDB((s) => s.coupons);
  const settings = useDB((s) => s.settings);
  const promos = useLivePromos('offers');
  const [tab, setTab] = useState<'all' | ServiceId>('all');
  const list = useMemo(() => packages.filter((p) => p.active && (tab === 'all' || p.service === tab)), [packages, tab]);
  const offers = coupons.filter((c) => c.active && c.code !== 'REFER500');

  return (
    <>
      <PageHero eyebrow="Offers and packages" title={<>Better prices. <em className="accent">Same careful work.</em></>} text="Current offers, ready packages with prices you can see, and plans that keep everything running all year." />

      {promos.length > 0 && (
        <section className="container-wide space-y-6 pb-6">
          {promos.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.06}>
              <PromoBanner promo={p} />
            </Reveal>
          ))}
        </section>
      )}

      <section className="container-wide section">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading eyebrow="Packages" title="Popular setups," accent="priced upfront." text="Pick a package as it is, or open it in the estimator and change anything. Prices include equipment, wiring, labour and GST." />
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button key={f} type="button" onClick={() => setTab(f)} aria-pressed={tab === f} className={cn('rounded-full px-4 py-2 text-[14px] font-medium transition', tab === f ? 'bg-ink-900 text-white shadow-soft' : 'bg-white text-ink-700 ring-1 ring-ink-900/10 hover:ring-ink-900/25')}>
                {f === 'all' ? 'All' : SERVICE_NAMES[f]}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {list.map((p, i) => (
            <Reveal key={p.id} delay={(i % 3) * 0.06}><PackageCard pkg={p} /></Reveal>
          ))}
        </div>
      </section>

      {(tab === 'all' || tab === 'cctv') && (
        <section className="container-wide pb-20 sm:pb-28">
          <BuilderBand image={WORK.setupRecorder} />
        </section>
      )}

      {offers.length > 0 && (
        <section className="bg-mist-100">
          <div className="container-wide section">
            <SectionHeading eyebrow="Offer codes" title="Codes you can" accent="use today." text="Enter a code in the estimator at the Options step, or open an offer link and it applies itself. One code per job." />
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {offers.map((c, i) => (
                <Reveal key={c.code} delay={i * 0.06}>
                  <div className="card flex h-full flex-col p-8">
                    <p className="font-serif text-[44px] italic leading-none text-flame-600">{c.type === 'percent' ? `${c.value}% off` : `${formatINR(c.value)} off`}</p>
                    <p className="mt-5 text-[17px] font-semibold text-ink-950">{c.label}</p>
                    <p className="mt-1 text-[14px] text-ink-500">{c.type === 'percent' ? `Up to ${formatINR(c.maxDiscount)} off` : 'Flat discount on your job'}</p>
                    <div className="mt-auto pt-6">
                      <button
                        type="button"
                        onClick={async () => toast({ title: (await copyText(c.code)) ? 'Code copied' : 'Copy the code manually', description: c.code })}
                        className="flex w-full items-center justify-between rounded-2xl border border-dashed border-ink-900/25 bg-mist-50 px-4 py-3 font-mono text-[16px] font-semibold tracking-[0.12em] text-ink-950 transition hover:bg-white"
                      >
                        {c.code}
                        <Copy className="h-4 w-4 text-ink-500" />
                      </button>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="container-wide section">
        <SectionHeading eyebrow="Annual maintenance" title="Keep it working," accent="all year." text="Scheduled check-ups, priority fault visits and a record of every service. We confirm your plan after seeing the system." />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {AMC_PLANS.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.06}>
              <div className={cn('flex h-full flex-col rounded-[28px] p-8', i === 1 ? 'surface-dark' : 'card')}>
                <span className={cn('grid h-12 w-12 place-items-center rounded-2xl', i === 1 ? 'bg-white/10' : 'bg-flame-50 ring-1 ring-flame-200')}>
                  <ShieldCheck className={cn('h-6 w-6', i === 1 ? 'text-flame-300' : 'text-flame-700')} strokeWidth={1.7} />
                </span>
                <h3 className={cn('mt-6 text-[24px] font-semibold tracking-[-0.03em]', i === 1 ? 'text-white' : 'text-ink-950')}>{p.name}</h3>
                <p className={cn('mt-1 text-[14px]', i === 1 ? 'text-white/70' : 'text-ink-500')}>{p.visits}</p>
                <ul className={cn('mt-6 flex-1 space-y-3 text-[15px]', i === 1 ? 'text-white/90' : 'text-ink-700')}>
                  {p.points.map((pt) => <li key={pt} className="flex gap-2.5"><Check className={cn('mt-0.5 h-4 w-4 shrink-0', i === 1 ? 'text-flame-300' : 'text-flame-600')} strokeWidth={2.5} />{pt}</li>)}
                </ul>
                <p className={cn('mt-8 text-[22px] font-semibold tracking-[-0.03em]', i === 1 ? 'text-white' : 'text-ink-950')}>{p.price}</p>
                <ButtonA className="mt-5" variant={i === 1 ? 'accent' : 'outline'} href={waLink(settings.whatsapp, `Hi, I’m interested in the ${p.name} AMC plan.`)} icon={<WhatsAppIcon className="h-4 w-4" />}>Ask about this plan</ButtonA>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container-wide pb-4">
        <Reveal>
          <div className="card grid gap-10 p-8 sm:p-14 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="eyebrow">Referral rewards</p>
              <h2 className="title-2 mt-5 text-ink-950">Share us. <em className="accent">You both save.</em></h2>
              <p className="lede mt-5 text-ink-500">{describeProgram(settings.referral)}</p>
              <Link to="/refer" className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink-900 hover:text-flame-700">How referrals work <ChevronRight className="h-4 w-4 text-flame-500" /></Link>
            </div>
            <ol className="space-y-3">
              {['Every customer gets a personal code and share link on their private page.', 'Your friend opens your link or enters the code in the estimator.', 'Once their work is done, your credit comes off your next job.'].map((t, i) => (
                <li key={t} className="flex items-center gap-4 rounded-2xl bg-mist-100 p-5 text-[16px] text-ink-800">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-900 font-serif text-[20px] italic text-white">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </section>
      <CtaBand />
    </>
  );
}
