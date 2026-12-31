import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Copy, ShieldCheck } from 'lucide-react';
import { describeProgram } from '@/lib/referrals';
import type { ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useMediaQuery } from '@/lib/hooks';
import { cn, copyText, formatINR, waLink } from '@/lib/utils';
import { SERVICE_NAMES } from '@/lib/pricing/defaults';
import { AMC_PLANS } from '@/data/content';
import { ButtonA } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Controls';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { PromoBanner, useLivePromos } from '@/components/site/Promo';
import { BuilderBand } from '@/components/site/BuilderBand';
import { WORK } from '@/data/photos';
import { PackageRows } from '@/components/site/PageParts';
import { CtaBand, PackageCard, PageHero, Reveal } from '@/components/site/SiteBits';

const FILTERS: ('all' | ServiceId)[] = ['all', 'cctv', 'electrical', 'security'];

export default function PackagesPage() {
  const packages = useDB((s) => s.packages);
  const coupons = useDB((s) => s.coupons);
  const settings = useDB((s) => s.settings);
  const promos = useLivePromos('offers');
  const wide = useMediaQuery('(min-width: 768px)');
  const [tab, setTab] = useState<'all' | ServiceId>('all');
  const active = useMemo(() => packages.filter((p) => p.active), [packages]);
  const list = useMemo(() => active.filter((p) => tab === 'all' || p.service === tab), [active, tab]);
  const filters = FILTERS.filter((f) => f === 'all' || active.some((p) => p.service === f));
  const offers = coupons.filter((c) => c.active && c.code !== 'REFER500');

  return (
    <>
      <PageHero wide eyebrow={promos.length ? 'Offers and packages' : 'Ready packages'} title={<>Clear prices. <em className="accent">Careful work.</em></>} text="Ready packages with prices you can see, and plans that keep everything running all year." />

      {promos.length > 0 && (
        <section className="container-wide overflow-hidden pb-6">
          <div className={promos.length > 1 ? 'swipe-row md:space-y-6' : undefined}>
            {promos.map((p) => <PromoBanner key={p.id} promo={p} />)}
          </div>
        </section>
      )}

      <section className={cn('container-wide pb-14 sm:pb-24', promos.length > 0 && 'pt-8 sm:pt-20')}>
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <SectionHeading eyebrow="Packages" title="Popular setups," accent="priced upfront." text="Take one as it is, or open it and change anything. Prices include equipment, wiring, labour and GST." />
          <Tabs className="lg:shrink-0" value={tab} onChange={setTab} items={filters.map((f) => ({ value: f, label: f === 'all' ? 'All' : SERVICE_NAMES[f] }))} />
        </div>
        {wide ? (
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {list.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 0.05}><PackageCard pkg={p} /></Reveal>
            ))}
          </div>
        ) : (
          <PackageRows key={tab} className="mt-5" items={list} />
        )}
      </section>

      {(tab === 'all' || tab === 'cctv') && (
        <section className="container-wide pb-14 sm:pb-24">
          <BuilderBand image={WORK.setupRecorder} />
        </section>
      )}

      {offers.length > 0 && (
        <section className="bg-mist-100">
          <div className="container-wide section">
            <SectionHeading eyebrow="Offer codes" title="Codes you can" accent="use today." text="Enter a code at the Options step of the estimate. One code per job." />
            <ul className="mt-7 grid gap-3 sm:mt-12 sm:gap-5 md:grid-cols-3">
              {offers.map((c) => (
                <li key={c.code} className="card flex flex-col p-5 sm:p-8">
                  <p className="font-serif text-[34px] italic leading-none text-flame-600 sm:text-[44px]">{c.type === 'percent' ? `${c.value}% off` : `${formatINR(c.value)} off`}</p>
                  <p className="mt-3 text-[16px] font-semibold text-ink-950 sm:mt-5 sm:text-[17px]">{c.label}</p>
                  <p className="mt-0.5 text-[14px] text-ink-500">{c.type === 'percent' ? `Up to ${formatINR(c.maxDiscount)} off` : 'Flat discount on your job'}</p>
                  <div className="mt-auto pt-4 sm:pt-6">
                    <button
                      type="button"
                      onClick={async () => toast({ title: (await copyText(c.code)) ? 'Code copied' : 'Copy the code by hand', description: c.code })}
                      className="flex h-12 w-full items-center justify-between rounded-2xl border border-dashed border-ink-900/25 bg-mist-50 px-4 font-mono text-[16px] font-semibold tracking-[0.12em] text-ink-950 transition hover:bg-white"
                      aria-label={`Copy the code ${c.code}`}
                    >
                      {c.code}
                      <Copy className="h-4 w-4 text-ink-500" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className={cn('container-wide overflow-hidden pb-14 sm:pb-24', offers.length > 0 && 'pt-14 sm:pt-24')}>
        <SectionHeading eyebrow="Yearly maintenance" title="Keep it working," accent="all year." text="Scheduled check-ups, priority fault visits and a record of every service. We confirm your plan after seeing the system." />
        <Reveal className="swipe-row-lg mt-6 lg:mt-12 lg:grid lg:grid-cols-3 lg:gap-6">
          {AMC_PLANS.map((p, i) => {
            const dark = i === 1;
            return (
              <div key={p.name} className={cn('flex flex-col rounded-[24px] p-6 sm:rounded-[28px] sm:p-8', dark ? 'surface-dark shadow-soft' : 'card')}>
                <span className={cn('grid h-12 w-12 place-items-center rounded-2xl', dark ? 'bg-white/10' : 'bg-flame-50 ring-1 ring-flame-200')}>
                  <ShieldCheck className={cn('h-6 w-6', dark ? 'text-flame-300' : 'text-flame-700')} strokeWidth={1.7} />
                </span>
                <h3 className={cn('mt-5 text-[23px] font-semibold tracking-[-0.03em] sm:mt-6 sm:text-[24px]', dark ? 'text-white' : 'text-ink-950')}>{p.name}</h3>
                <p className={cn('mt-1 text-[14px]', dark ? 'text-white/75' : 'text-ink-500')}>{p.visits}</p>
                <ul className={cn('mt-5 flex-1 space-y-3 text-[15px] sm:mt-6', dark ? 'text-white/90' : 'text-ink-700')}>
                  {p.points.map((pt) => <li key={pt} className="flex gap-2.5"><Check className={cn('mt-0.5 h-4 w-4 shrink-0', dark ? 'text-flame-300' : 'text-flame-600')} strokeWidth={2.5} />{pt}</li>)}
                </ul>
                <p className={cn('mt-7 text-[22px] font-semibold tracking-[-0.03em]', dark ? 'text-white' : 'text-ink-950')}>{p.price}</p>
                <ButtonA className="mt-4" size="lg" variant={dark ? 'accent' : 'outline'} href={waLink(settings.whatsapp, `Hi, I’m interested in the ${p.name} maintenance plan.`)} icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>Ask about this plan</ButtonA>
              </div>
            );
          })}
        </Reveal>
      </section>

      {settings.referral.enabled && (
        <section className="container-wide">
          <Reveal>
            <div className="card grid gap-7 p-6 sm:gap-10 sm:p-14 lg:grid-cols-2 lg:items-center">
              <div>
                <p className="eyebrow">Referral rewards</p>
                <h2 className="title-2 mt-4 text-ink-950 sm:mt-5">Share us. <em className="accent">You both save.</em></h2>
                <p className="lede mt-4 text-ink-500 sm:mt-5">{describeProgram(settings.referral)}</p>
                <Link to="/refer" className="mt-3 inline-flex h-11 items-center gap-1.5 text-[15px] font-semibold text-ink-900 hover:text-flame-700 sm:mt-5">How referrals work <ChevronRight className="h-4 w-4 text-flame-500" /></Link>
              </div>
              <ol className="divide-y divide-ink-900/[0.07] rounded-[20px] bg-mist-50 ring-1 ring-ink-900/[0.06]">
                {['Every customer gets a personal code and share link on their private page.', 'Your friend opens your link or enters the code in the estimator.', 'Once their work is done, your credit comes off your next job.'].map((t, i) => (
                  <li key={t} className="flex items-center gap-4 p-4 text-[15px] leading-snug text-ink-800 sm:p-5 sm:text-[16px]">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-900 font-serif text-[20px] italic text-white">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>
        </section>
      )}
      <CtaBand />
    </>
  );
}
