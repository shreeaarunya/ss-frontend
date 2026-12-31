import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, ChevronUp, CircleCheck, Download, Info, Lock, MessageCircle, PhoneCall, Sparkles, Tag } from 'lucide-react';
import type { ApplianceId, Area, EstimateInput, EstimateResult, PointType, PropertyInput, SecuritySystem, ServiceId, Tier, TierInfo } from '@/types';
import { cableRunPerCamera, estimateAllTiers, storageNeededTB } from '@/lib/pricing/engine';
import { breakdown, type LineGroupId } from '@/lib/quote';
import {
  APPLIANCES, defaultInput, ELECTRICAL_JOBS, POINT_TYPES, PROPERTY_TYPES, RECORDING_DAYS, SECURITY_SYSTEMS, SERVICE_NAMES, SIZE_LABELS, SIZES, suggestCameras, suggestPoints,
} from '@/lib/pricing/defaults';
import { usePricing } from '@/lib/hooks';
import { getReferral, getSource } from '@/lib/source';
import { withWelcomeOffer } from '@/lib/referrals';
import { lookupReferral, submitEstimate, type ReferralLookup } from '@/lib/actions';
import { between } from '@/lib/messages';
import { cn, formatINR, formatNumber, isEmail, normalizePhone, sum } from '@/lib/utils';
import { useDB, type ContactInput } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { SERVICES } from '@/data/content';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Input, Switch, Textarea } from '@/components/ui/Field';
import { OptionCard, Segmented, Slider, Stepper } from '@/components/ui/Controls';
import { AnimatedINR } from '@/components/ui/Feedback';
import { Media } from '@/components/ui/Media';
import { Modal } from '@/components/ui/Overlay';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { PropertyArt, ServiceBadge } from '@/components/brand/Brand';
import { MoreDetails, NextSteps } from '@/components/site/ContactBits';
import { showFirstError, useFormCheck } from '@/lib/form';

const STEPS = ['Service', 'Property', 'Requirements', 'Options', 'Your details'];
const MULTI_FLOOR = new Set(['house', 'office', 'school', 'commercial']);

type Update = (fn: (d: EstimateInput) => void) => void;
type Contact = ContactInput & { consent: boolean };

// ---- the answers so far, so a reload or a look at another page does not lose them ----------------
// Only the job itself is kept, in this tab. Names and numbers are not.

const KEY = 'ss-estimate-1';
interface Saved {
  input: EstimateInput;
  step: number;
  cams: boolean;
  points: boolean;
}

function readSaved(): Saved | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null;
    return v?.input?.service ? { ...v, input: { ...defaultInput(v.input.service), ...v.input } } : null;
  } catch {
    return null;
  }
}

function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // private window: nothing was kept
  }
}

export default function EstimatePage() {
  const ctx = usePricing();
  const tiers = useDB((s) => s.estimator.tiers);
  const areas = useDB((s) => s.areas);
  const coupons = useDB((s) => s.coupons);
  const loc = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preset = (loc.state ?? null) as { input?: EstimateInput; step?: number; packageName?: string } | null;

  // Offer links from promotions arrive as /estimate?coupon=CODE.
  const urlCoupon = params.get('coupon')?.trim().toUpperCase() || undefined;
  const urlCouponValid = !!urlCoupon && coupons.some((c) => c.active && c.code === urlCoupon);
  const [start] = useState<Saved>(() => {
    const svc = params.get('service');
    const asked = svc === 'cctv' || svc === 'electrical' || svc === 'security' ? svc : null;
    const saved = preset?.input ? null : readSaved();
    const kept = saved && (!asked || saved.input.service === asked) ? saved : null;
    const input = preset?.input ? structuredClone(preset.input) : kept?.input ?? defaultInput(asked ?? 'cctv');
    // The area is always theirs to choose: a wrong one would put the wrong travel in the price.
    if (!kept && (!preset?.input || preset.packageName)) input.property.area = '';
    if (urlCouponValid) input.coupon = urlCoupon;
    const step = preset?.step ?? (preset?.input ? 2 : asked ? Math.max(1, kept?.step ?? 1) : kept?.step ?? 0);
    return { input, step, cams: !!preset?.input || !!kept?.cams, points: !!preset?.input || !!kept?.points };
  });
  const [input, setInput] = useState<EstimateInput>(start.input);
  useEffect(() => {
    if (urlCouponValid) toast({ title: `${urlCoupon} applied`, description: 'The offer is already in your price.' });
    // once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [step, setStep] = useState<number>(start.step);
  const [camsTouched, setCamsTouched] = useState(start.cams);
  const [pointsTouched, setPointsTouched] = useState(start.points);
  const [contact, setContact] = useState<Contact>({ name: '', phone: '', email: '', address: '', message: '', consent: false });
  const [referral, setReferral] = useState(getReferral());
  const program = useDB((s) => s.settings.referral);
  const [referralInfo, setReferralInfo] = useState<ReferralLookup | null>(null);
  useEffect(() => {
    const code = referral.trim();
    if (!code) {
      setReferralInfo(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      lookupReferral(code).then((r) => { if (live) setReferralInfo(r); }).catch(() => { if (live) setReferralInfo({ valid: false }); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [referral]);
  const [couponText, setCouponText] = useState(input.coupon ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sheet, setSheet] = useState(false);
  const [sending, setSending] = useState(false);
  const packageName = preset?.packageName;

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ input, step, cams: camsTouched, points: pointsTouched } satisfies Saved));
    } catch {
      // private window: the answers just aren't remembered
    }
  }, [input, step, camsTouched, pointsTouched]);

  // A friend's referral code adds the welcome offer, unless the visitor's own code saves more.
  const offer = useMemo(() => withWelcomeOffer(input, ctx, program, !!referralInfo?.valid), [input, ctx, program, referralInfo]);
  const all = useMemo(() => estimateAllTiers(offer.input, offer.ctx), [offer]);
  const current = all[input.tier];

  const update: Update = (fn) =>
    setInput((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });

  const setProperty = (patch: Partial<PropertyInput>) =>
    update((d) => {
      d.property = { ...d.property, ...patch };
      if (!MULTI_FLOOR.has(d.property.type)) d.property.floors = 1;
      if (!camsTouched) Object.assign(d.cctv, suggestCameras(d.property));
      if (!pointsTouched) d.electrical.points = suggestPoints(d.property);
    });

  // Every new step starts at its top. The first one is left where the page opened.
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [step]);

  const next = () => {
    if (step === 1 && !input.property.area) {
      setErrors({ area: 'Choose your area, so any travel is in the price.' });
      showFirstError();
      return;
    }
    if (step === 2 && current.total <= 0) {
      setErrors({ items: input.service === 'security' ? 'Pick at least one system.' : 'Add at least one item to get a price.' });
      showFirstError();
      return;
    }
    setErrors({});
    setStep((s) => Math.min(4, s + 1));
  };
  const back = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  };

  const applyCoupon = () => {
    const code = couponText.trim().toUpperCase();
    if (!code) return;
    const c = coupons.find((x) => x.active && x.code === code);
    if (!c) {
      setErrors((e) => ({ ...e, coupon: 'That code is not valid or has ended.' }));
      return;
    }
    setErrors(({ coupon: _gone, ...rest }) => rest);
    update((d) => { d.coupon = code; });
    toast({ title: 'Offer applied', description: c.label });
  };

  const phone = normalizePhone(contact.phone);
  const form = useFormCheck({
    name: !contact.name.trim() && 'Please enter your name.',
    phone: !phone && 'Enter a 10-digit mobile number, like 98765 43210.',
    area: !input.property.area && 'Choose your area, so any travel is in the price.',
    email: !!contact.email?.trim() && !isEmail(contact.email) && 'Check the email address.',
    consent: !contact.consent && 'Please tick this, so we may contact you about the estimate.',
  });
  const submit = () => {
    if (sending || !form.ok()) return;
    setSending(true);
    submitEstimate({ input, contact: { ...contact, phone: phone! }, source: getSource(), referral: referral || undefined, kind: packageName ? 'package' : 'estimate', packageName })
      .then((lead) => {
        forget();
        toast({ title: 'Your estimate is ready', description: `Reference ${lead.ref}` });
        navigate(`/q/${lead.token}?new=1`);
      })
      .catch((err: Error) => {
        setSending(false);
        toast({ tone: 'error', title: 'Your estimate was not sent', description: err.message });
      });
  };

  return (
    <div className="bg-mist-50">
      <div className="container-wide pb-36 pt-5 sm:pt-12 lg:pb-24 lg:pt-16">
        <div className={cn('max-w-3xl', step > 0 && 'max-sm:sr-only')}>
          {packageName && <p className="eyebrow mb-4">{packageName}</p>}
          <h1 className="title-1 text-ink-950">Price your job <em className="accent">in a minute.</em></h1>
          <p className="lede mt-2 text-ink-600 sm:mt-5">Itemised from our current rates, with GST.<span className="max-sm:hidden"> We confirm the final price after a site visit.</span></p>
        </div>

        <div ref={top} className="scroll-mt-[4.5rem] sm:scroll-mt-24">
          <StepBar step={step} onJump={(i) => { if (i < step) { setErrors({}); setStep(i); } }} className={cn(step === 0 ? 'mt-5 sm:mt-8' : 'max-sm:pt-1 sm:mt-8')} />
        </div>

        <div className="mt-5 grid gap-6 sm:mt-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
          {/* On phones the step sits straight on the page, so its cards get the full width. */}
          <div className="min-w-0 sm:rounded-[32px] sm:bg-white sm:p-10 sm:shadow-soft sm:ring-1 sm:ring-ink-900/[0.05]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.18 }}>
                {step === 0 && <StepService input={input} onPick={(svc) => { update((d) => { d.service = svc; }); setStep(1); }} />}
                {step === 1 && <StepProperty input={input} areas={areas} setProperty={(p) => { setProperty(p); if (p.area) setErrors({}); }} error={errors.area} />}
                {step === 2 && (
                  <StepRequirements
                    input={input}
                    update={update}
                    tierName={tiers[input.tier].name}
                    bitrate={ctx.config.bitrate[input.tier]}
                    autoRun={cableRunPerCamera({ ...input, cctv: { ...input.cctv, cableRun: 0 } }, ctx)}
                    onCams={() => setCamsTouched(true)}
                    onPoints={() => setPointsTouched(true)}
                  />
                )}
                {step === 2 && errors.items && current.total <= 0 && <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-[15px] font-medium text-red-800 ring-1 ring-red-200">{errors.items}</p>}
                {step === 3 && <StepOptions input={input} all={all} tiers={tiers} update={update} couponText={couponText} setCouponText={setCouponText} applyCoupon={applyCoupon} couponError={errors.coupon} />}
                {step === 4 && <StepContact contact={contact} setContact={setContact} referral={referral} setReferral={setReferral} referralInfo={referralInfo} errors={form.errors} onSubmit={submit} areas={areas} area={input.property.area} setArea={(area) => setProperty({ area })} />}
              </motion.div>
            </AnimatePresence>
            <div className="mt-10 hidden items-center justify-between border-t border-ink-900/[0.07] pt-6 lg:flex">
              <Button variant="ghost" size="lg" onClick={back} disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />}>Back</Button>
              {step < 4
                ? <Button variant="accent" size="lg" onClick={next} iconRight={<ArrowRight className="h-4 w-4" />}>{step === 3 ? 'Continue' : 'Next'}</Button>
                : <Button variant="accent" size="lg" onClick={submit} loading={sending} iconRight={<ArrowRight className="h-4 w-4" />}>See my itemised estimate</Button>}
            </div>
          </div>
          <aside className="hidden lg:sticky lg:top-20 lg:block">
            <Summary input={input} result={current} tier={tiers[input.tier]} />
          </aside>
        </div>
      </div>

      {/* Phones and tablets: back, the price so far and the way on. The first step moves on by itself. */}
      {step > 0 && (
        <div className="glass-light fixed inset-x-0 bottom-0 z-40 border-t border-ink-900/[0.08] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
          <div className="container-wide flex items-center gap-3 max-[359px]:gap-2 max-[359px]:px-3">
            <Button variant="outline" onClick={back} className="h-[52px] w-[52px] shrink-0 !px-0" aria-label="Back"><ArrowLeft className="h-5 w-5" /></Button>
            <button type="button" onClick={() => setSheet(true)} className="min-w-0 flex-1 text-left" aria-label="See what is in the price">
              <span className="flex items-center gap-1 whitespace-nowrap text-[13px] font-medium text-ink-500">With GST <ChevronUp className="h-4 w-4 text-flame-700" /></span>
              <span className="block truncate text-[22px] font-semibold leading-tight tracking-[-0.035em] text-ink-950 tabular-nums max-[359px]:text-[19px]">{current.total > 0 ? <AnimatedINR value={current.total} /> : 'Add items'}</span>
            </button>
            {step < 4
              ? <Button variant="accent" onClick={next} className="h-[52px] shrink-0 !px-7" iconRight={<ArrowRight className="h-[18px] w-[18px]" />}>Next</Button>
              : <Button variant="accent" onClick={submit} loading={sending} className="h-[52px] shrink-0 !px-6 max-[359px]:!px-4">See estimate</Button>}
          </div>
        </div>
      )}
      <Modal open={sheet} onClose={() => setSheet(false)} title="What is in the price">
        <Summary input={input} result={current} tier={tiers[input.tier]} bare />
      </Modal>
    </div>
  );
}

function StepBar({ step, onJump, className }: { step: number; onJump: (i: number) => void; className?: string }) {
  return (
    <div className={className}>
      <div className="sm:hidden">
        <p className="flex items-baseline justify-between gap-4 text-[14px]"><span className="font-semibold text-ink-950">{STEPS[step]}</span><span className="text-ink-500">Step {step + 1} of {STEPS.length}</span></p>
        <div className="mt-2.5 grid grid-cols-5 gap-1.5" aria-hidden>
          {STEPS.map((label, i) => <span key={label} className={cn('h-1.5 rounded-full transition-colors duration-300', i <= step ? 'bg-flame-500' : 'bg-ink-900/10')} />)}
        </div>
      </div>
      <ol className="hidden items-center gap-2 sm:flex">
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={label} className="flex flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => onJump(i)}
                disabled={!done}
                aria-current={active ? 'step' : undefined}
                className={cn('flex h-11 items-center gap-2 whitespace-nowrap rounded-full pl-2 pr-4 text-sm font-semibold transition', active ? 'bg-ink-900 text-white' : done ? 'bg-white text-ink-900 ring-1 ring-ink-900/10 hover:ring-ink-900/25' : 'text-ink-500 max-lg:pr-2')}
              >
                <span className={cn('grid h-7 w-7 place-items-center rounded-full text-[13px]', active ? 'bg-flame-500 text-ink-950' : done ? 'bg-emerald-100 text-emerald-800' : 'bg-ink-900/[0.07] text-ink-600')}>
                  {done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                </span>
                <span className={cn(!active && 'max-lg:sr-only')}>{label}</span>
              </button>
              {i < STEPS.length - 1 && <span className={cn('h-px flex-1', done ? 'bg-emerald-300' : 'bg-ink-900/10')} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StepTitle({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mb-4 sm:mb-6">
      <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink-950">{title}</h2>
      {text && <p className="mt-1.5 text-[16px] leading-snug text-ink-600">{text}</p>}
    </div>
  );
}

function GroupLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-3">
      <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-ink-950 sm:text-[15px]">{children}</h3>
      {hint && <p className="mt-0.5 text-[14px] leading-snug text-ink-500">{hint}</p>}
    </div>
  );
}

function StepService({ input, onPick }: { input: EstimateInput; onPick: (s: ServiceId) => void }) {
  const photos = useDB((s) => s.site.services);
  return (
    <>
      <StepTitle title="What do you need?" />
      <div className="grid gap-3 sm:grid-cols-3">
        {SERVICES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s.id)}
            aria-pressed={input.service === s.id}
            className="group flex w-full items-center gap-4 overflow-hidden rounded-[24px] bg-white p-2.5 text-left shadow-soft ring-1 ring-ink-900/[0.07] transition hover:ring-flame-400 active:scale-[0.99] sm:flex-col sm:items-stretch sm:gap-0 sm:p-0 sm:shadow-none"
          >
            <Media
              src={photos[s.id].image}
              alt=""
              eager
              sizes="(min-width: 640px) 33vw, 112px"
              className="h-[92px] w-[92px] shrink-0 rounded-[17px] sm:aspect-[4/3] sm:h-auto sm:w-full sm:rounded-none"
              imgClassName="transition duration-500 group-hover:scale-105"
              fallback={<span className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-[17px] bg-flame-50 sm:aspect-[4/3] sm:h-auto sm:w-full sm:rounded-none"><s.icon className="h-8 w-8 text-flame-700" /></span>}
            />
            <span className="min-w-0 flex-1 sm:block sm:p-5">
              <span className="block text-[18px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">{s.name}</span>
              <span className="mt-1.5 text-[14px] leading-snug text-ink-500 max-sm:line-clamp-2 sm:block">{s.short}</span>
            </span>
            <ChevronRight className="mr-1.5 h-5 w-5 shrink-0 text-ink-400 sm:hidden" />
          </button>
        ))}
      </div>
    </>
  );
}

function StepProperty({ input, areas, setProperty, error }: { input: EstimateInput; areas: Area[]; setProperty: (p: Partial<PropertyInput>) => void; error?: string }) {
  const p = input.property;
  return (
    <>
      <StepTitle title="Where is it?" text="This sets the cable length and our suggested setup." />
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {PROPERTY_TYPES.map((t) => {
          const active = p.type === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => setProperty({ type: t.id })}
              className={cn('flex min-w-0 flex-col items-start gap-2.5 rounded-[20px] bg-white p-3 text-left ring-1 ring-inset transition max-[359px]:p-2 sm:gap-3 sm:p-4', active ? 'bg-flame-50 ring-2 ring-flame-500' : 'ring-ink-900/[0.1] hover:ring-ink-900/30')}
            >
              <PropertyArt type={t.id} className={cn('h-9 w-9 sm:h-11 sm:w-11', active ? 'text-flame-700' : 'text-ink-800')} />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold leading-tight text-ink-950 max-[359px]:text-[13px] max-[359px]:tracking-[-0.02em] sm:text-[16px]">{t.label}</span>
                <span className="mt-0.5 hidden text-sm text-ink-500 sm:block">{t.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-7 space-y-7">
        <div role="group" aria-label="Size">
          <GroupLabel>Size</GroupLabel>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            {SIZES.map((sz) => (
              <button key={sz} type="button" aria-pressed={p.size === sz} onClick={() => setProperty({ size: sz })} className={cn('min-h-[50px] rounded-2xl px-2 py-2 text-[15px] font-semibold leading-tight transition max-[359px]:text-[13px]', p.size === sz ? 'bg-ink-900 text-white' : 'bg-white text-ink-900 ring-1 ring-inset ring-ink-900/[0.1] hover:ring-ink-900/30')}>
                {SIZE_LABELS[p.type][sz]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-7 sm:grid-cols-2">
          {MULTI_FLOOR.has(p.type) && (
            <div className="flex items-center justify-between gap-4 sm:block">
              <div>
                <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-ink-950 sm:text-[15px]">Floors</h3>
                <p className="mt-0.5 text-[14px] leading-snug text-ink-500 sm:mb-3">Each one adds cable.</p>
              </div>
              <Stepper value={p.floors} onChange={(v) => setProperty({ floors: v })} min={1} max={10} label="floors" />
            </div>
          )}
          <Field label={<span className="text-[17px] font-semibold tracking-[-0.015em] sm:text-[15px]">Area in Goa</span>} htmlFor="est-area" hint="Any travel charge shows in the price." error={error}>
            <AreaPicker id="est-area" areas={areas} value={p.area} onChange={(v) => setProperty({ area: v })} invalid={!!error} />
          </Field>
        </div>
      </div>
    </>
  );
}

/** Amounts to count up and down: one joined list on phones, two columns on wider screens. */
function CounterList({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-ink-900/[0.07] rounded-[20px] bg-white ring-1 ring-ink-900/[0.09] sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:rounded-none sm:bg-transparent sm:ring-0 sm:[&>*]:rounded-2xl sm:[&>*]:ring-1 sm:[&>*]:ring-ink-900/[0.09]">{children}</div>;
}

function CounterRow({ title, hint, value, onChange, max = 64, step = 1 }: { title: string; hint?: string; value: number; onChange: (v: number) => void; max?: number; step?: number }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[16px] font-medium leading-snug text-ink-950 sm:text-[15px]">{title}</p>
        {hint && <p className="mt-0.5 text-[14px] leading-snug text-ink-500">{hint}</p>}
      </div>
      <Stepper value={value} onChange={onChange} max={max} step={step} label={title.toLowerCase()} />
    </div>
  );
}

function StepRequirements({ input, update, tierName, bitrate, autoRun, onCams, onPoints }: { input: EstimateInput; update: Update; tierName: string; bitrate: number; autoRun: number; onCams: () => void; onPoints: () => void }) {
  const p = input.property;
  const sizeLabel = SIZE_LABELS[p.type][p.size];

  if (input.service === 'cctv') {
    const c = input.cctv;
    const sug = suggestCameras(p);
    const need = storageNeededTB(c.indoor + c.outdoor, bitrate, c.days);
    return (
      <>
        <StepTitle title="How many cameras?" text="Cover every entrance, the parking, and anywhere valuables are kept." />
        <CounterList>
          <CounterRow title="Indoor cameras" hint="Rooms, halls and counters" value={c.indoor} onChange={(v) => { onCams(); update((d) => { d.cctv.indoor = v; }); }} />
          <CounterRow title="Outdoor cameras" hint="Gates, parking and compound" value={c.outdoor} onChange={(v) => { onCams(); update((d) => { d.cctv.outdoor = v; }); }} />
        </CounterList>
        {(sug.indoor !== c.indoor || sug.outdoor !== c.outdoor) && (
          <button type="button" onClick={() => update((d) => { d.cctv.indoor = sug.indoor; d.cctv.outdoor = sug.outdoor; })} className="mt-1.5 flex min-h-[44px] items-center gap-2 text-left text-[15px] font-semibold leading-snug text-flame-700 hover:underline sm:text-sm">
            <Sparkles className="h-4 w-4 shrink-0" /> Use our suggestion for {sizeLabel}: {sug.indoor} indoor, {sug.outdoor} outdoor
          </button>
        )}
        <div className="mt-7 space-y-8">
          <Field label="Days of recording to keep" hint={`About ${need.toFixed(1)} TB at ${tierName} quality. We fit a disk with room to spare.`}>
            <Segmented full value={c.days} onChange={(v) => update((d) => { d.cctv.days = v; })} options={RECORDING_DAYS.map((d) => ({ value: d, label: <>{d}<span className="max-[399px]:sr-only"> days</span></> }))} ariaLabel="Days of recording" />
          </Field>
          <div>
            <GroupLabel>Wiring finish</GroupLabel>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <OptionCard selected={c.wiring === 'casing'} onClick={() => update((d) => { d.cctv.wiring = 'casing'; })} title="PVC casing" description="Neat, on the wall. Quickest." />
              <OptionCard selected={c.wiring === 'concealed'} onClick={() => update((d) => { d.cctv.wiring = 'concealed'; })} title="Concealed" description="Inside the wall. Cleanest look." />
              <OptionCard selected={c.wiring === 'existing'} onClick={() => update((d) => { d.cctv.wiring = 'existing'; })} title="Existing pipes" description="Reuse conduit already in place." />
            </div>
          </div>
          <div>
            <GroupLabel hint="The in-between costs a camera price leaves out. All of it shows in your breakdown.">Cable and installation</GroupLabel>
            <div className="divide-y divide-ink-900/[0.07] rounded-[20px] bg-white px-4 ring-1 ring-ink-900/[0.09]">
              <div className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[16px] font-medium text-ink-950 sm:text-[15px]">Cable for each camera</p>
                    <p className="mt-0.5 text-[14px] leading-snug text-ink-500">
                      {(c.cableRun ?? 0) > 0 ? 'On average, set by you.' : 'Our average for this size. Move it up if the recorder is far away.'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-mist-100 px-3 py-1 text-[15px] font-semibold tabular-nums text-ink-950">{(c.cableRun ?? 0) > 0 ? c.cableRun : autoRun} m</span>
                </div>
                <Slider
                  className="mt-2"
                  min={5}
                  max={80}
                  value={(c.cableRun ?? 0) > 0 ? c.cableRun! : autoRun}
                  onChange={(v) => update((d) => { d.cctv.cableRun = v; })}
                  label="Average cable per camera in metres"
                />
                {(c.cableRun ?? 0) > 0 && (
                  <button type="button" onClick={() => update((d) => { d.cctv.cableRun = 0; })} className="flex min-h-[40px] items-center text-[14px] font-semibold text-flame-700 hover:underline">Use our average again</button>
                )}
              </div>
              <div className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="text-[16px] font-medium text-ink-950 sm:text-[15px]">New power points</p>
                  <p className="mt-0.5 text-[14px] leading-snug text-ink-500">If there is no socket near the recorder</p>
                </div>
                <Stepper value={c.powerPoints ?? 0} onChange={(v) => update((d) => { d.cctv.powerPoints = v; })} max={10} label="power points" />
              </div>
              <Switch className="py-4" checked={!!c.height} onChange={(v) => update((d) => { d.cctv.height = v; })} label="Cameras higher than 12 ft" description="Needs a ladder or scaffold. Adds a small labour charge per camera." />
              <Switch className="py-4" checked={!!c.rack} onChange={(v) => update((d) => { d.cctv.rack = v; })} label="Lockable rack for the recorder" description="Keeps the recorder safe from tampering." />
            </div>
          </div>
          <div>
            <GroupLabel>Extras</GroupLabel>
            <div className="divide-y divide-ink-900/[0.07] rounded-[20px] bg-white px-4 ring-1 ring-ink-900/[0.09]">
              <Switch className="py-4" checked={c.mobile} onChange={(v) => update((d) => { d.cctv.mobile = v; })} label="Live view on my phone" description="We install and set up the app before we leave." />
              <Switch className="py-4" checked={c.night === 'colour'} onChange={(v) => update((d) => { d.cctv.night = v ? 'colour' : 'ir'; })} label="Colour night vision" description="See colours at night instead of black and white. Included in Premium." />
              <Switch className="py-4" checked={c.audio} onChange={(v) => update((d) => { d.cctv.audio = v; })} label="Audio" description="Hear what happens at the gate. Built into Professional and Premium outdoor cameras." />
              <Switch className="py-4" checked={c.ups} onChange={(v) => update((d) => { d.cctv.ups = v; })} label="Backup power (UPS)" description="Keeps recording during power cuts." />
              <Switch className="py-4" checked={c.monitor} onChange={(v) => update((d) => { d.cctv.monitor = v; })} label="Viewing monitor" description="A 22-inch screen near the recorder." />
            </div>
          </div>
          <Link to="/cctv-builder" className="group flex items-center justify-between gap-4 rounded-[20px] bg-flame-50 p-4 text-[15px] leading-snug ring-1 ring-flame-200 transition hover:bg-flame-100 sm:text-sm">
            <span><span className="font-semibold text-ink-950">Know exactly what you want?</span> <span className="text-ink-600">Pick the resolution, recorder and every accessory yourself.</span></span>
            <ArrowRight className="h-[18px] w-[18px] shrink-0 text-flame-700 transition group-hover:translate-x-0.5" />
          </Link>
        </div>
      </>
    );
  }

  if (input.service === 'electrical') {
    const e = input.electrical;
    const sug = suggestPoints(p);
    const load = sum(APPLIANCES.map((a) => (e.appliances[a.id] ?? 0) * a.watts));
    return (
      <>
        <StepTitle title="What work do you need?" />
        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
          {ELECTRICAL_JOBS.map((j) => (
            <OptionCard key={j.id} selected={e.job === j.id} onClick={() => update((d) => { d.electrical.job = j.id; })} title={j.label} description={j.hint} />
          ))}
        </div>
        <div className="mt-8">
          {(e.job === 'wiring' || e.job === 'rewiring' || e.job === 'points') && (
            <>
              <GroupLabel hint={`${formatNumber(sum(Object.values(e.points)))} in total`}>Points needed</GroupLabel>
              <button type="button" onClick={() => update((d) => { d.electrical.points = sug; })} className="-mt-1 mb-2 flex min-h-[44px] items-center gap-2 text-left text-[15px] font-semibold leading-snug text-flame-700 hover:underline sm:text-sm">
                <Sparkles className="h-4 w-4 shrink-0" /> Use the usual number for {sizeLabel}
              </button>
              <CounterList>
                {POINT_TYPES.map((pt) => (
                  <CounterRow key={pt.id} title={pt.label} hint={pt.hint} value={e.points[pt.id]} onChange={(v) => { onPoints(); update((d) => { d.electrical.points[pt.id as PointType] = v; }); }} max={120} />
                ))}
              </CounterList>
              <Field className="mt-6" label="Finish">
                <Segmented full value={e.finish} onChange={(v) => update((d) => { d.electrical.finish = v; })} options={[{ value: 'concealed', label: 'Inside the wall' }, { value: 'surface', label: 'On the wall' }]} />
              </Field>
            </>
          )}
          {e.job === 'inverter' && (
            <>
              <GroupLabel>What should keep running in a power cut?</GroupLabel>
              <CounterList>
                {APPLIANCES.map((a) => (
                  <CounterRow key={a.id} title={a.label} hint={`About ${a.watts} W each`} value={e.appliances[a.id]} onChange={(v) => update((d) => { d.electrical.appliances[a.id as ApplianceId] = v; })} max={30} />
                ))}
              </CounterList>
              <Field className="mt-6" label="Backup time" hint={`Total load about ${formatNumber(load)} W.`}>
                <Segmented full value={e.backupHours} onChange={(v) => update((d) => { d.electrical.backupHours = v; })} options={[2, 3, 4, 6, 8].map((h) => ({ value: h, label: `${h} h` }))} />
              </Field>
            </>
          )}
          {(e.job === 'load' || e.job === 'connection') && (
            <div className="space-y-5">
              <Field label="Supply type">
                <Segmented full value={e.phase} onChange={(v) => update((d) => { d.electrical.phase = v; })} options={[{ value: 'single', label: 'Single phase' }, { value: 'three', label: 'Three phase' }]} />
              </Field>
              <InfoBox>We prepare and file the application and do the site work. Electricity Department fees and deposits are paid separately, as per their schedule.</InfoBox>
            </div>
          )}
          {e.job === 'testing' && <InfoBox>We test earth resistance, insulation on every circuit, RCCB trip time and polarity, then give you a written report with observations and recommendations. Priced for {sizeLabel.toLowerCase()}.</InfoBox>}
        </div>
      </>
    );
  }

  const s = input.security;
  const toggle = (id: SecuritySystem) => update((d) => { d.security.systems = d.security.systems.includes(id) ? d.security.systems.filter((x) => x !== id) : [...d.security.systems, id]; });
  return (
    <>
      <StepTitle title="Which systems?" text="Pick one or more. They can share cabling and work together." />
      <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
        {SECURITY_SYSTEMS.map((sys) => (
          <OptionCard key={sys.id} selected={s.systems.includes(sys.id)} onClick={() => toggle(sys.id)} title={sys.label} description={sys.hint} />
        ))}
      </div>
      <div className="mt-8 space-y-6">
        {s.systems.includes('alarm') && (
          <ConfigBlock title="Burglar alarm">
            <CounterRow title="Door and window sensors" value={s.alarm.doors} onChange={(v) => update((d) => { d.security.alarm.doors = v; })} />
            <CounterRow title="Motion sensors" value={s.alarm.motion} onChange={(v) => update((d) => { d.security.alarm.motion = v; })} />
            <CounterRow title="Sirens" value={s.alarm.sirens} onChange={(v) => update((d) => { d.security.alarm.sirens = v; })} max={6} />
            <CounterRow title="Remote key fobs" value={s.alarm.remotes} onChange={(v) => update((d) => { d.security.alarm.remotes = v; })} max={10} />
          </ConfigBlock>
        )}
        {s.systems.includes('vdp') && (
          <ConfigBlock title="Video door phone">
            <CounterRow title="Door units" value={s.vdp.doors} onChange={(v) => update((d) => { d.security.vdp.doors = Math.max(1, v); })} max={6} />
            <CounterRow title="Indoor monitors" value={s.vdp.monitors} onChange={(v) => update((d) => { d.security.vdp.monitors = Math.max(1, v); })} max={8} />
          </ConfigBlock>
        )}
        {s.systems.includes('access') && (
          <ConfigBlock title="Access control and attendance">
            <CounterRow title="Doors" value={s.access.doors} onChange={(v) => update((d) => { d.security.access.doors = Math.max(1, v); })} max={20} />
            <div className="p-3 sm:col-span-2 sm:p-4">
              <Segmented full ariaLabel="How people open the door" value={s.access.mode} onChange={(v) => update((d) => { d.security.access.mode = v; })} options={[{ value: 'card', label: 'Card' }, { value: 'finger', label: 'Fingerprint' }, { value: 'face', label: 'Face' }]} />
            </div>
            <Switch className="p-4 sm:col-span-2" checked={s.access.attendance} onChange={(v) => update((d) => { d.security.access.attendance = v; })} label="Attendance reports" description="Monthly staff attendance from the same devices." />
          </ConfigBlock>
        )}
        {s.systems.includes('boom') && (
          <ConfigBlock title="Boom barrier">
            <CounterRow title="Lanes" value={s.boom.lanes} onChange={(v) => update((d) => { d.security.boom.lanes = Math.max(1, v); })} max={6} />
            <Switch checked={s.boom.rfid} onChange={(v) => update((d) => { d.security.boom.rfid = v; })} label="RFID for residents’ vehicles" className="p-4" />
            {s.boom.rfid && <CounterRow title="Vehicle tags" value={s.boom.tags} onChange={(v) => update((d) => { d.security.boom.tags = v; })} max={1000} step={10} />}
          </ConfigBlock>
        )}
        {s.systems.includes('flap') && (
          <ConfigBlock title="Flap barrier">
            <CounterRow title="Lanes" value={s.flap.lanes} onChange={(v) => update((d) => { d.security.flap.lanes = Math.max(1, v); })} max={8} />
          </ConfigBlock>
        )}
        {s.systems.includes('epabx') && (
          <ConfigBlock title="EPABX / intercom">
            <CounterRow title="Phone lines" value={s.epabx.lines} onChange={(v) => update((d) => { d.security.epabx.lines = Math.max(1, v); })} max={8} />
            <CounterRow title="Extensions" value={s.epabx.extensions} onChange={(v) => update((d) => { d.security.epabx.extensions = Math.max(2, v); })} max={32} />
          </ConfigBlock>
        )}
      </div>
    </>
  );
}

function ConfigBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <GroupLabel>{title}</GroupLabel>
      <CounterList>{children}</CounterList>
    </div>
  );
}

function InfoBox({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-[20px] bg-white p-4 text-[15px] leading-relaxed text-ink-700 ring-1 ring-ink-900/[0.09] sm:bg-mist-50 sm:text-sm">
      <Info className="mt-1 h-4 w-4 shrink-0 text-ink-500" />
      <p>{children}</p>
    </div>
  );
}

function StepOptions({ input, all, tiers, update, couponText, setCouponText, applyCoupon, couponError }: { input: EstimateInput; all: Record<Tier, EstimateResult>; tiers: Record<Tier, TierInfo>; update: Update; couponText: string; setCouponText: (v: string) => void; applyCoupon: () => void; couponError?: string }) {
  const order: Tier[] = ['good', 'better', 'best'];
  return (
    <>
      <StepTitle title="Choose your option" text="Same plan, three grades of equipment. You can still change it at the site visit." />
      <div className="grid gap-3 xl:grid-cols-3" role="radiogroup" aria-label="Grade of equipment">
        {order.map((t) => {
          const r = all[t];
          const active = input.tier === t;
          return (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => update((d) => { d.tier = t; })}
              className={cn('relative flex h-full flex-col rounded-[22px] bg-white p-5 text-left ring-inset transition', active ? 'shadow-soft ring-2 ring-flame-500' : 'ring-1 ring-ink-900/[0.1] hover:ring-ink-900/30')}
            >
              <span className="flex w-full items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[20px] font-semibold leading-tight tracking-[-0.025em] text-ink-950">{tiers[t].name}</span>
                    {t === 'better' && <span className="rounded-full bg-flame-100 px-2.5 py-0.5 text-[12px] font-semibold text-flame-800">Most chosen</span>}
                  </span>
                  <span className="mt-1 block text-[15px] leading-snug text-ink-500 sm:text-sm">{tiers[t].tagline}</span>
                </span>
                <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full', active ? 'bg-flame-500 text-ink-950' : 'ring-2 ring-inset ring-ink-900/15')}>{active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
              </span>
              <span className="mt-3 block text-[26px] font-semibold leading-none tracking-[-0.04em] text-ink-950 tabular-nums">{formatINR(r.low)}</span>
              <span className="mt-1.5 block text-[14px] text-ink-500">to {formatINR(r.high)}, with GST</span>
              <span className={cn('mt-4 block space-y-2 text-[15px] leading-snug text-ink-700 sm:text-sm', !active && 'max-xl:hidden')}>
                {tiers[t].features[input.service].map((f) => (
                  <span key={f} className="flex gap-2.5"><Check className="mt-[3px] h-4 w-4 shrink-0 text-flame-600" strokeWidth={2.75} />{f}</span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-6 rounded-[22px] bg-white p-5 ring-1 ring-ink-900/[0.09]">
        <label htmlFor="est-coupon" className="flex items-center gap-2 text-[16px] font-semibold text-ink-950 sm:text-[15px]"><Tag className="h-4 w-4 text-flame-600" />Have an offer code?</label>
        <div className="mt-3 flex gap-2">
          <Input id="est-coupon" value={couponText} onChange={(e) => setCouponText(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } }} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Type the code" invalid={!!couponError} />
          <Button variant="outline" size="lg" className="shrink-0" onClick={applyCoupon}>Apply</Button>
        </div>
        {couponError && <p role="alert" className="mt-2 text-[14px] font-medium text-red-700">{couponError}</p>}
        {input.coupon && !couponError && <p className="mt-2.5 flex items-center gap-1.5 text-[15px] font-medium text-emerald-800"><CircleCheck className="h-4 w-4" />{input.coupon} is in your price</p>}
      </div>
    </>
  );
}

function StepContact({ contact, setContact, referral, setReferral, referralInfo, errors, onSubmit, areas, area, setArea }: { areas: Area[]; area: string; setArea: (v: string) => void; contact: Contact; setContact: (c: Contact) => void; referral: string; setReferral: (v: string) => void; referralInfo: ReferralLookup | null; errors: Record<string, string>; onSubmit: () => void }) {
  const set = (patch: Partial<Contact>) => setContact({ ...contact, ...patch });
  const owner = useDB((s) => s.settings.ownerName).split(' ')[0];
  const hours = useDB((s) => s.settings.hours);
  const features = useFeatures();
  const askEmail = emailFirst(features);
  const email = (
    <Field className={askEmail ? 'sm:col-span-2' : undefined} label="Email" htmlFor="c-email" optional={askEmail} error={errors.email} hint={askEmail ? 'Your estimate and every update go here.' : undefined}>
      <Input id="c-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => set({ email: e.target.value })} invalid={!!errors.email} />
    </Field>
  );
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <StepTitle title="Last step, your details" text="Your itemised estimate opens right after this." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" htmlFor="c-name" error={errors.name}>
          <Input id="c-name" autoComplete="name" value={contact.name} onChange={(e) => set({ name: e.target.value })} invalid={!!errors.name} />
        </Field>
        <Field label="Mobile number" htmlFor="c-phone" error={errors.phone} hint={features.whatsapp ? 'A copy of the estimate goes here on WhatsApp.' : undefined}>
          <Input id="c-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={contact.phone} onChange={(e) => set({ phone: e.target.value })} invalid={!!errors.phone} />
        </Field>
        {askEmail && email}
        <Field className="sm:col-span-2" label="Area in Goa" htmlFor="c-area" error={errors.area}>
          <AreaPicker id="c-area" areas={areas} value={area} onChange={setArea} invalid={!!errors.area} />
        </Field>
      </div>
      <Checkbox className="mt-4" id="c-consent" checked={contact.consent} onChange={(v) => set({ consent: v })} label="Contact me by phone, WhatsApp or email about this estimate" description="We never share your number or send promotions without asking." />
      {errors.consent && <p role="alert" className="mt-1 text-[14px] font-medium text-red-700">{errors.consent}</p>}
      <MoreDetails className="mt-5" label={askEmail ? 'Add an address, note or code' : 'Add an address, email, note or code'} open={!!errors.email && !askEmail}>
        <Field label="Address or landmark" htmlFor="c-addr">
          <Input id="c-addr" autoComplete="street-address" value={contact.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        {!askEmail && email}
        <Field className="sm:col-span-2" label="Anything else we should know?" htmlFor="c-msg">
          <Textarea id="c-msg" rows={3} value={contact.message} onChange={(e) => set({ message: e.target.value })} placeholder="Best time to call, access to the site, existing equipment…" />
        </Field>
        <Field
          className="sm:col-span-2"
          label="Referral code"
          htmlFor="c-ref"
          hint="From a friend who used us before."
          error={referral.trim() && referralInfo && !referralInfo.valid ? 'We could not find that code. Check it with your friend.' : undefined}
        >
          <Input id="c-ref" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={referral} onChange={(e) => setReferral(e.target.value.toUpperCase())} />
        </Field>
      </MoreDetails>
      {referralInfo?.valid && <p className="mt-4 flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-[15px] font-medium leading-snug text-emerald-900 ring-1 ring-emerald-200"><CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{referralInfo.name}’s code: {referralInfo.offer} off is in your price.</p>}
      <NextSteps
        className="mt-7"
        items={[
          features.whatsapp ? { icon: MessageCircle, title: 'Instant copy', text: 'On your WhatsApp, with a link to the PDF' } : { icon: Download, title: 'Instant copy', text: askEmail ? 'On the next screen, and by email' : 'On the next screen, as a PDF too' },
          { icon: PhoneCall, title: `${owner} calls you`, text: `Between ${between(hours)}` },
          { icon: Lock, title: 'Private link', text: <>Only you can see it. <Link to="/privacy" target="_blank" className="underline underline-offset-2">Privacy</Link></> },
        ]}
      />
      <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>Send</button>
    </form>
  );
}

/** Colours for the breakdown bar. Each group is also named with its amount, so colour is never the only cue. */
const GROUP_COLOR: Record<LineGroupId, string> = {
  equipment: '#0B2D36',
  materials: 'rgb(var(--accent-500))',
  labour: 'rgb(var(--accent-300))',
  travel: '#6F8C93',
  other: '#B9C4C6',
};

/** Where the money goes: equipment, wiring and fittings, labour and travel, each item priced. */
function Breakdown({ lines, subtotal, className }: { lines: EstimateResult['lines']; subtotal: number; className?: string }) {
  const groups = breakdown(lines);
  const [open, setOpen] = useState<LineGroupId | null>(null);
  if (!groups.length) return null;
  return (
    <div className={className}>
      <p className="text-[15px] font-semibold text-ink-950">Where the money goes</p>
      <div className="mt-3 flex h-2.5 gap-[2px] overflow-hidden rounded-full" aria-hidden>
        {groups.map((g) => (
          <span key={g.id} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(g.amount / Math.max(subtotal, 1)) * 100}%`, background: GROUP_COLOR[g.id] }} />
        ))}
      </div>
      <ul className="mt-3 divide-y divide-ink-900/[0.07]">
        {groups.map((g) => {
          const isOpen = open === g.id;
          return (
            <li key={g.id}>
              <button type="button" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen} className="flex min-h-[60px] w-full items-center gap-3 py-2.5 text-left">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: GROUP_COLOR[g.id] }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-snug text-ink-950">{g.label}</span>
                  <span className="block truncate text-[13px] text-ink-500">{g.lines.length} item{g.lines.length > 1 ? 's' : ''}, {Math.round((g.amount / Math.max(subtotal, 1)) * 100)}%</span>
                </span>
                <span className="text-[15px] font-semibold tabular-nums text-ink-950">{formatINR(g.amount)}</span>
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-400 transition', isOpen && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                    {g.lines.map((l, i) => (
                      <li key={l.key + i} className="flex items-baseline justify-between gap-3 pb-3 pl-[22px] text-[14px] leading-snug">
                        <span className="min-w-0 text-ink-700">
                          {l.name}
                          <span className="block text-[13px] text-ink-500 tabular-nums">{formatNumber(l.qty)} {l.unit} × {formatINR(l.rate)}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-ink-900">{formatINR(l.amount)}</span>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Summary({ input, result, tier, bare }: { input: EstimateInput; result: EstimateResult; tier: TierInfo; bare?: boolean }) {
  const sizeLabel = SIZE_LABELS[input.property.type][input.property.size];
  const ptype = PROPERTY_TYPES.find((t) => t.id === input.property.type)!.label;
  return (
    <div className={cn(!bare && 'overflow-hidden rounded-[32px] bg-white shadow-soft ring-1 ring-ink-900/[0.05]')}>
      <div className={cn('relative overflow-hidden bg-ink-900 text-white', bare ? 'rounded-[22px] p-5' : 'p-7')}>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(80% 90% at 100% 0%, rgb(var(--accent-500) / 0.28), transparent 70%)' }} />
        <div className="relative">
          <div className="flex items-center gap-3">
            <ServiceBadge service={input.service} size="sm" className="bg-white/10" />
            <div className="min-w-0">
              <p className="text-[16px] font-semibold leading-snug">{result.summary}</p>
              <p className="mt-0.5 text-[14px] leading-snug text-white/70">{ptype}, {sizeLabel}{input.property.area ? `, ${input.property.area}` : ''}</p>
            </div>
          </div>
          <p className="mt-5 text-[14px] font-medium text-white/70">{tier.name} option, with GST</p>
          <p className="mt-1.5 text-[clamp(1.7rem,8vw,2.35rem)] font-semibold leading-none tracking-[-0.045em] tabular-nums">
            {result.total > 0 ? <><AnimatedINR value={result.low} /> <span className="text-white/50">–</span> <AnimatedINR value={result.high} /></> : <span className="text-white/60">Add items</span>}
          </p>
          {result.discount > 0 && <p className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[13px] font-semibold text-emerald-200"><Tag className="h-3.5 w-3.5" />{formatINR(result.discount)} off applied</p>}
        </div>
      </div>
      <div className={cn(bare ? 'pt-6' : 'p-7')}>
        {result.lines.length > 0 && <Breakdown lines={result.lines} subtotal={result.subtotal} />}
        {result.total > 0 && (
          <dl className="mt-3 space-y-2 border-t border-ink-900/[0.07] pt-4 text-[14px]">
            <div className="flex justify-between text-ink-600"><dt>Subtotal</dt><dd className="tabular-nums">{formatINR(result.subtotal)}</dd></div>
            {result.discount > 0 && <div className="flex justify-between font-medium text-emerald-800"><dt>{result.discountLabel?.split(':')[0] ?? 'Discount'}</dt><dd className="tabular-nums">-{formatINR(result.discount)}</dd></div>}
            <div className="flex justify-between text-ink-600"><dt>{result.gstIncluded ? 'GST (included)' : 'GST'}</dt><dd className="tabular-nums">{formatINR(result.gst)}</dd></div>
            <div className="flex justify-between pt-1 text-[17px] font-semibold text-ink-950"><dt>Estimated total</dt><dd className="tabular-nums">{formatINR(result.total)}</dd></div>
          </dl>
        )}
        {result.highlights.length > 0 && (
          <ul className="mt-6 space-y-2.5 border-t border-ink-900/[0.07] pt-5 text-[14px] leading-snug text-ink-700">
            {result.highlights.map((h) => (
              <li key={h} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={2.75} />{h}</li>
            ))}
          </ul>
        )}
        {result.notes.length > 0 && (
          <div className="mt-5 space-y-2">
            {result.notes.map((n) => (
              <p key={n} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-500"><Info className="mt-0.5 h-4 w-4 shrink-0" />{n}</p>
            ))}
          </div>
        )}
        <p className="mt-5 border-t border-ink-900/[0.07] pt-4 text-[13px] text-ink-500">{SERVICE_NAMES[input.service]}, priced from our current rates</p>
      </div>
    </div>
  );
}
