import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleCheck, Info, Lock, MessageCircle, PhoneCall, Sparkles, Tag } from 'lucide-react';
import type { ApplianceId, EstimateInput, EstimateResult, PointType, PropertyInput, SecuritySystem, ServiceId, Tier, TierInfo } from '@/types';
import { cableRunPerCamera, estimateAllTiers, storageNeededTB } from '@/lib/pricing/engine';
import { breakdown, type LineGroupId } from '@/lib/quote';
import {
  APPLIANCES, defaultInput, ELECTRICAL_JOBS, POINT_TYPES, PROPERTY_TYPES, RECORDING_DAYS, SECURITY_SYSTEMS, SERVICE_NAMES, SIZE_LABELS, SIZES, suggestCameras, suggestPoints,
} from '@/lib/pricing/defaults';
import { usePricing, useTitle } from '@/lib/hooks';
import { getReferral, getSource } from '@/lib/source';
import { withWelcomeOffer } from '@/lib/referrals';
import { lookupReferral, submitEstimate, type ReferralLookup } from '@/lib/actions';
import { cn, formatINR, formatNumber, normalizePhone, sum } from '@/lib/utils';
import { useDB, type ContactInput } from '@/store/db';
import { toast } from '@/store/ui';
import { SERVICES } from '@/data/content';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/Field';
import { OptionCard, Segmented, Slider, Stepper } from '@/components/ui/Controls';
import { AnimatedINR, Badge } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { PropertyArt, ServiceBadge } from '@/components/brand/Brand';
import { Switch } from '@/components/ui/Field';

const STEPS = ['Service', 'Property', 'Requirements', 'Options', 'Your details'];
const MULTI_FLOOR = new Set(['house', 'office', 'school', 'commercial']);

type Update = (fn: (d: EstimateInput) => void) => void;

export default function EstimatePage() {
  useTitle('Instant estimate');
  const ctx = usePricing();
  const tiers = useDB((s) => s.estimator.tiers);
  const areas = useDB((s) => s.areas);
  const coupons = useDB((s) => s.coupons);
  const loc = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preset = (loc.state ?? null) as { input?: EstimateInput; step?: number; packageName?: string } | null;
  const wizardTop = useRef<HTMLDivElement>(null);

  // Offer links from promotions arrive as /estimate?coupon=CODE.
  const urlCoupon = params.get('coupon')?.trim().toUpperCase() || undefined;
  const urlCouponValid = !!urlCoupon && coupons.some((c) => c.active && c.code === urlCoupon);
  const [input, setInput] = useState<EstimateInput>(() => {
    const svc = params.get('service');
    const base = preset?.input ? structuredClone(preset.input) : defaultInput(svc === 'electrical' || svc === 'security' ? svc : 'cctv');
    if (urlCouponValid) base.coupon = urlCoupon;
    return base;
  });
  useEffect(() => {
    if (urlCouponValid) toast({ title: `${urlCoupon} applied`, description: 'The offer is already in your price.' });
    // once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [step, setStep] = useState<number>(() => preset?.step ?? (preset?.input ? 2 : params.get('service') ? 1 : 0));
  const [camsTouched, setCamsTouched] = useState(!!preset?.input);
  const [pointsTouched, setPointsTouched] = useState(!!preset?.input);
  const [contact, setContact] = useState<ContactInput & { consent: boolean }>({ name: '', phone: '', email: '', address: '', message: '', consent: false });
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

  useEffect(() => {
    wizardTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const canNext =
    step === 0 ? true : step === 1 ? !!input.property.area : step === 2 ? current.total > 0 : true;

  const next = () => canNext && setStep((s) => Math.min(4, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const applyCoupon = () => {
    const code = couponText.trim().toUpperCase();
    if (!code) return;
    const c = coupons.find((x) => x.active && x.code === code);
    if (!c) {
      setErrors((e) => ({ ...e, coupon: 'That code is not valid or has ended.' }));
      return;
    }
    setErrors((prev) => {
      const nextErrors = { ...prev };
      delete nextErrors.coupon;
      return nextErrors;
    });
    update((d) => { d.coupon = code; });
    toast({ title: 'Offer applied', description: c.label });
  };

  const submit = () => {
    const e: Record<string, string> = {};
    if (!contact.name.trim()) e.name = 'Please enter your name.';
    const phone = normalizePhone(contact.phone);
    if (!phone) e.phone = 'Enter a 10-digit mobile number, like 98765 43210.';
    if (contact.email && !/^\S+@\S+\.\S+$/.test(contact.email)) e.email = 'Check the email address.';
    if (!contact.consent) e.consent = 'Please allow us to contact you about this estimate.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSending(true);
    submitEstimate({ input, contact: { ...contact, phone: phone! }, source: getSource(), referral: referral || undefined, kind: packageName ? 'package' : 'estimate', packageName })
      .then((lead) => {
        toast({ title: 'Your estimate is ready', description: `Reference ${lead.ref}` });
        navigate(`/q/${lead.token}?new=1`);
      })
      .catch((err: Error) => {
        setSending(false);
        toast({ tone: 'error', title: 'Your estimate was not sent', description: err.message });
      });
  };

  const primary =
    step < 4 ? (
      <Button onClick={next} disabled={!canNext} iconRight={<ArrowRight className="h-4 w-4" />}>
        {step === 3 ? 'Continue' : 'Next'}
      </Button>
    ) : (
      <Button onClick={submit} loading={sending} iconRight={<ArrowRight className="h-4 w-4" />}>
        See my itemised estimate
      </Button>
    );

  return (
    <div className="bg-mist-50">
      <div className="container-wide pb-32 pt-12 lg:pb-24 lg:pt-16">
        <div className="max-w-3xl">
          <p className="eyebrow">Instant price{packageName ? ` · ${packageName}` : ''}</p>
          <h1 className="title-1 mt-4 text-ink-950">Price your job in a minute.</h1>
          <p className="lede mt-5 text-ink-500">Every camera, metre of cable, fitting and hour of labour, itemised from our current rates, with GST. The final price is confirmed after a site visit.</p>
        </div>

        <StepBar step={step} onJump={(i) => i < step && setStep(i)} />

        <div ref={wizardTop} className="mt-6 grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
          <div className="rounded-[32px] bg-white p-6 shadow-soft ring-1 ring-black/[0.04] sm:p-10">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.18 }}>
                {step === 0 && <StepService input={input} onPick={(svc) => { update((d) => { d.service = svc; }); setStep(1); }} />}
                {step === 1 && <StepProperty input={input} areas={areas} setProperty={setProperty} />}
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
                {step === 3 && <StepOptions input={input} all={all} tiers={tiers} update={update} couponText={couponText} setCouponText={setCouponText} applyCoupon={applyCoupon} couponError={errors.coupon} />}
                {step === 4 && <StepContact contact={contact} setContact={setContact} referral={referral} setReferral={setReferral} referralInfo={referralInfo} errors={errors} />}
              </motion.div>
            </AnimatePresence>
            <div className="mt-10 hidden items-center justify-between border-t border-black/[0.06] pt-6 sm:flex">
              <Button variant="ghost" onClick={back} disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />}>Back</Button>
              {primary}
            </div>
          </div>
          <aside className="hidden lg:sticky lg:top-20 lg:block">
            <Summary input={input} result={current} tier={tiers[input.tier]} />
          </aside>
        </div>
      </div>

      {/* phone: sticky price bar */}
      <div className="glass-light fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <div className="flex items-center gap-3">
          {step > 0 && (
            <Button variant="outline" size="icon" onClick={back} aria-label="Back"><ArrowLeft className="h-4 w-4" /></Button>
          )}
          <button type="button" onClick={() => setSheet(true)} className="min-w-0 flex-1 text-left">
            <span className="block text-[11px] font-medium text-mist-500">{tiers[input.tier].name} · incl. GST · tap for breakdown</span>
            <span className="block truncate text-[1.45rem] font-semibold leading-tight tracking-[-0.035em] text-ink-950">
              {current.total > 0 ? <><AnimatedINR value={current.low} /> – <AnimatedINR value={current.high} /></> : '—'}
            </span>
          </button>
          {primary}
        </div>
      </div>
      <Modal open={sheet} onClose={() => setSheet(false)} title="Your estimate so far">
        <Summary input={input} result={current} tier={tiers[input.tier]} bare />
      </Modal>
    </div>
  );
}

function StepBar({ step, onJump }: { step: number; onJump: (i: number) => void }) {
  return (
    <div className="mt-8">
      <div className="flex items-center justify-between text-sm sm:hidden">
        <span className="font-semibold text-ink-950">Step {step + 1} of {STEPS.length}: {STEPS[step]}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist-200 sm:hidden">
        <motion.div className="h-full rounded-full bg-filament-x" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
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
                className={cn('flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-sm font-semibold transition', active ? 'bg-ink-950 text-white' : done ? 'bg-white text-ink-900 ring-1 ring-mist-200 hover:ring-mist-300' : 'text-mist-400')}
              >
                <span className={cn('grid h-6 w-6 place-items-center rounded-full text-xs', active ? 'bg-flame-500 text-white' : done ? 'bg-emerald-500 text-white' : 'bg-mist-200 text-mist-500')}>
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                {label}
              </button>
              {i < STEPS.length - 1 && <span className={cn('h-px flex-1', done ? 'bg-emerald-300' : 'bg-mist-200')} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StepTitle({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-2xl font-semibold tracking-tight text-ink-950">{title}</h2>
      {text && <p className="mt-1 text-mist-600">{text}</p>}
    </div>
  );
}

function StepService({ input, onPick }: { input: EstimateInput; onPick: (s: ServiceId) => void }) {
  return (
    <>
      <StepTitle title="What do you need?" text="Pick one. You can come back for another service later." />
      <div className="grid gap-3">
        {SERVICES.map((s) => (
          <OptionCard key={s.id} selected={input.service === s.id} onClick={() => onPick(s.id)} icon={<s.icon className="h-5 w-5" />} title={s.name} description={s.short}>
            <span className="mt-3 flex flex-wrap gap-1.5">
              {s.offerings.slice(0, 4).map((o) => (
                <span key={o.title} className="rounded-full bg-mist-100 px-2.5 py-0.5 text-xs font-medium text-mist-600">{o.title}</span>
              ))}
            </span>
          </OptionCard>
        ))}
      </div>
    </>
  );
}

function StepProperty({ input, areas, setProperty }: { input: EstimateInput; areas: ReturnType<typeof useDB.getState>['areas']; setProperty: (p: Partial<PropertyInput>) => void }) {
  const p = input.property;
  return (
    <>
      <StepTitle title="Tell us about the property" text="This sets cable lengths and the suggested setup." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {PROPERTY_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={p.type === t.id}
            onClick={() => setProperty({ type: t.id })}
            className={cn('flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition', p.type === t.id ? 'border-flame-500 bg-flame-50/40 shadow-[0_0_0_4px_rgb(var(--accent-500)/0.14)]' : 'border-black/[0.09] hover:border-black/20')}
          >
            <PropertyArt type={t.id} className={cn('h-11 w-11', p.type === t.id ? 'text-flame-700' : 'text-ink-800')} />
            <span>
              <span className="block font-semibold text-ink-950">{t.label}</span>
              <span className="block text-sm text-mist-500">{t.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-7 space-y-6">
        <Field label="Size">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SIZES.map((sz) => (
              <button key={sz} type="button" aria-pressed={p.size === sz} onClick={() => setProperty({ size: sz })} className={cn('rounded-xl border px-3 py-2.5 text-sm font-semibold transition', p.size === sz ? 'border-ink-950 bg-ink-950 text-white' : 'border-black/[0.09] text-ink-900 hover:border-black/20')}>
                {SIZE_LABELS[p.type][sz]}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          {MULTI_FLOOR.has(p.type) && (
            <Field label="Floors" hint="Each extra floor adds cable runs.">
              <Stepper value={p.floors} onChange={(v) => setProperty({ floors: v })} min={1} max={10} label="floors" />
            </Field>
          )}
          <Field label="Area in Goa" htmlFor="est-area" hint="Travel charges, if any, are shown in the estimate.">
            <AreaPicker id="est-area" areas={areas} value={p.area} onChange={(v) => setProperty({ area: v })} />
          </Field>
        </div>
      </div>
    </>
  );
}

function CounterRow({ title, hint, value, onChange, max = 64, step = 1 }: { title: string; hint?: string; value: number; onChange: (v: number) => void; max?: number; step?: number }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-black/[0.09] px-4 py-3">
      <div className="min-w-0">
        <p className="font-semibold text-ink-950">{title}</p>
        {hint && <p className="text-sm text-mist-500">{hint}</p>}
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
        <Link to="/cctv-builder" className="group mb-5 flex items-center justify-between gap-4 rounded-2xl bg-flame-50 px-4 py-3.5 text-sm ring-1 ring-flame-200 transition hover:bg-flame-100">
          <span><span className="font-semibold text-ink-950">Know exactly what you want?</span> <span className="text-ink-600">Pick the system, resolution, recorder and every accessory yourself.</span></span>
          <ArrowRight className="h-4 w-4 shrink-0 text-flame-700 transition group-hover:translate-x-0.5" />
        </Link>
        <div className="grid gap-3 sm:grid-cols-2">
          <CounterRow title="Indoor cameras" hint="Domes for rooms, halls and counters" value={c.indoor} onChange={(v) => { onCams(); update((d) => { d.cctv.indoor = v; }); }} />
          <CounterRow title="Outdoor cameras" hint="Weatherproof, for gates and parking" value={c.outdoor} onChange={(v) => { onCams(); update((d) => { d.cctv.outdoor = v; }); }} />
        </div>
        {(sug.indoor !== c.indoor || sug.outdoor !== c.outdoor) && (
          <button type="button" onClick={() => update((d) => { d.cctv.indoor = sug.indoor; d.cctv.outdoor = sug.outdoor; })} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-flame-600 hover:underline">
            <Sparkles className="h-4 w-4" /> Use our suggestion for {sizeLabel.toLowerCase()}: {sug.indoor} indoor, {sug.outdoor} outdoor
          </button>
        )}
        <div className="mt-8 space-y-7">
          <Field label="Days of recording to keep" hint={`About ${need.toFixed(1)} TB at ${tierName} quality. We fit a disk with room to spare.`}>
            <Segmented full value={c.days} onChange={(v) => update((d) => { d.cctv.days = v; })} options={RECORDING_DAYS.map((d) => ({ value: d, label: `${d} days` }))} ariaLabel="Days of recording" />
          </Field>
          <div>
            <p className="mb-2 text-sm font-medium text-ink-900">Wiring finish</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <OptionCard selected={c.wiring === 'casing'} onClick={() => update((d) => { d.cctv.wiring = 'casing'; })} title="PVC casing" description="Neat, on the wall. Quickest." />
              <OptionCard selected={c.wiring === 'concealed'} onClick={() => update((d) => { d.cctv.wiring = 'concealed'; })} title="Concealed" description="Inside the wall. Cleanest look." />
              <OptionCard selected={c.wiring === 'existing'} onClick={() => update((d) => { d.cctv.wiring = 'existing'; })} title="Existing pipes" description="Reuse conduit already in place." />
            </div>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-ink-900">Wiring and installation</p>
            <p className="mb-3 text-[13px] text-mist-500">The in-between costs a camera price leaves out. All of it shows in your breakdown.</p>
            <div className="divide-y divide-black/[0.06] rounded-2xl border border-black/[0.09] px-4">
              <div className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink-950">Cable from each camera to the recorder</p>
                    <p className="text-sm text-mist-500">
                      {(c.cableRun ?? 0) > 0 ? `${c.cableRun} m on average, set by you.` : `About ${autoRun} m on average for a ${sizeLabel.toLowerCase()} property. Increase it if the recorder is far away.`}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-mist-100 px-3 py-1 text-sm font-semibold tabular-nums">{(c.cableRun ?? 0) > 0 ? c.cableRun : autoRun} m</span>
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
                  <button type="button" onClick={() => update((d) => { d.cctv.cableRun = 0; })} className="mt-1 text-[13px] font-medium text-flame-600 hover:underline">Use our estimate again</button>
                )}
              </div>
              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-medium text-ink-950">New power points</p>
                  <p className="text-sm text-mist-500">A socket near the recorder or cameras, if there is none</p>
                </div>
                <Stepper value={c.powerPoints ?? 0} onChange={(v) => update((d) => { d.cctv.powerPoints = v; })} max={10} label="power points" />
              </div>
              <Switch className="py-4" checked={!!c.height} onChange={(v) => update((d) => { d.cctv.height = v; })} label="Cameras higher than 12 ft" description="Needs a ladder or scaffold. Adds a small labour charge per camera." />
              <Switch className="py-4" checked={!!c.rack} onChange={(v) => update((d) => { d.cctv.rack = v; })} label="Lockable rack for the recorder" description="Keeps the recorder safe from tampering." />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-ink-900">Extras</p>
            <div className="divide-y divide-mist-100 rounded-2xl border border-mist-200 px-4">
              <Switch className="py-3.5" checked={c.mobile} onChange={(v) => update((d) => { d.cctv.mobile = v; })} label="Live view on my phone" description="We install and set up the app before we leave." />
              <Switch className="py-3.5" checked={c.night === 'colour'} onChange={(v) => update((d) => { d.cctv.night = v ? 'colour' : 'ir'; })} label="Colour night vision" description="See colours at night instead of black and white. Included in Premium." />
              <Switch className="py-3.5" checked={c.audio} onChange={(v) => update((d) => { d.cctv.audio = v; })} label="Audio" description="Hear what happens at the gate. Built into Professional and Premium outdoor cameras." />
              <Switch className="py-3.5" checked={c.ups} onChange={(v) => update((d) => { d.cctv.ups = v; })} label="Backup power (UPS)" description="Keeps recording during power cuts." />
              <Switch className="py-3.5" checked={c.monitor} onChange={(v) => update((d) => { d.cctv.monitor = v; })} label="Viewing monitor" description="A 22-inch screen near the recorder." />
            </div>
          </div>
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
        <div className="grid gap-3 sm:grid-cols-2">
          {ELECTRICAL_JOBS.map((j) => (
            <OptionCard key={j.id} selected={e.job === j.id} onClick={() => update((d) => { d.electrical.job = j.id; })} title={j.label} description={j.hint} />
          ))}
        </div>
        <div className="mt-8">
          {(e.job === 'wiring' || e.job === 'rewiring' || e.job === 'points') && (
            <>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <p className="text-sm font-medium text-ink-900">Points needed <span className="text-mist-500">({formatNumber(sum(Object.values(e.points)))} in total)</span></p>
                <button type="button" onClick={() => update((d) => { d.electrical.points = sug; })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-flame-600 hover:underline">
                  <Sparkles className="h-4 w-4" /> Typical for {sizeLabel.toLowerCase()}
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {POINT_TYPES.map((pt) => (
                  <CounterRow key={pt.id} title={pt.label} hint={pt.hint} value={e.points[pt.id]} onChange={(v) => { onPoints(); update((d) => { d.electrical.points[pt.id as PointType] = v; }); }} max={120} />
                ))}
              </div>
              <Field className="mt-6" label="Finish">
                <Segmented full value={e.finish} onChange={(v) => update((d) => { d.electrical.finish = v; })} options={[{ value: 'concealed', label: 'Concealed in walls' }, { value: 'surface', label: 'Surface, in casing' }]} />
              </Field>
            </>
          )}
          {e.job === 'inverter' && (
            <>
              <p className="mb-3 text-sm font-medium text-ink-900">What should keep running in a power cut?</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {APPLIANCES.map((a) => (
                  <CounterRow key={a.id} title={a.label} hint={`About ${a.watts} W each`} value={e.appliances[a.id]} onChange={(v) => update((d) => { d.electrical.appliances[a.id as ApplianceId] = v; })} max={30} />
                ))}
              </div>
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
      <div className="grid gap-3 sm:grid-cols-2">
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
            <div className="sm:col-span-2">
              <Segmented full value={s.access.mode} onChange={(v) => update((d) => { d.security.access.mode = v; })} options={[{ value: 'card', label: 'Card' }, { value: 'finger', label: 'Fingerprint' }, { value: 'face', label: 'Face' }]} />
            </div>
            <Switch className="sm:col-span-2" checked={s.access.attendance} onChange={(v) => update((d) => { d.security.access.attendance = v; })} label="Attendance reports" description="Monthly staff attendance from the same devices." />
          </ConfigBlock>
        )}
        {s.systems.includes('boom') && (
          <ConfigBlock title="Boom barrier">
            <CounterRow title="Lanes" value={s.boom.lanes} onChange={(v) => update((d) => { d.security.boom.lanes = Math.max(1, v); })} max={6} />
            <Switch checked={s.boom.rfid} onChange={(v) => update((d) => { d.security.boom.rfid = v; })} label="RFID for residents’ vehicles" />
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
      <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-mist-500">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function InfoBox({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-ink-100 bg-ink-50 p-4 text-sm leading-relaxed text-ink-800">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
      <p>{children}</p>
    </div>
  );
}

function StepOptions({ input, all, tiers, update, couponText, setCouponText, applyCoupon, couponError }: { input: EstimateInput; all: Record<Tier, EstimateResult>; tiers: Record<Tier, TierInfo>; update: Update; couponText: string; setCouponText: (v: string) => void; applyCoupon: () => void; couponError?: string }) {
  const order: Tier[] = ['good', 'better', 'best'];
  return (
    <>
      <StepTitle title="Choose your option" text="Same plan, three grades of equipment. You can change your mind at the site visit." />
      <div className="grid gap-3 md:grid-cols-3">
        {order.map((t) => {
          const r = all[t];
          const active = input.tier === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={active}
              onClick={() => update((d) => { d.tier = t; })}
              className={cn('relative flex h-full flex-col rounded-2xl border p-5 text-left transition', active ? 'border-flame-500 bg-white shadow-[0_0_0_4px_rgb(var(--accent-500)/0.14)]' : 'border-black/[0.09] bg-white hover:border-black/20')}
            >
              {t === 'better' && <Badge tone="flame" className="absolute -top-2.5 left-5">Most chosen</Badge>}
              <span className="flex items-center justify-between">
                <span className="text-[20px] font-semibold tracking-[-0.025em] text-ink-950">{tiers[t].name}</span>
                <span className={cn('grid h-5 w-5 place-items-center rounded-full border', active ? 'border-flame-500 bg-flame-500 text-white' : 'border-mist-300')}>{active && <Check className="h-3 w-3" strokeWidth={3} />}</span>
              </span>
              <span className="text-sm text-mist-500">{tiers[t].tagline}</span>
              <span className="mt-4 text-[1.7rem] font-semibold leading-none tracking-[-0.04em] text-ink-950 tabular-nums">{formatINR(r.low)}</span>
              <span className="text-sm text-mist-500">to {formatINR(r.high)}, incl. GST</span>
              <ul className="mt-4 space-y-1.5 text-sm">
                {tiers[t].features[input.service].map((f) => (
                  <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-flame-500" />{f}</li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
      <div className="mt-8 rounded-2xl border border-dashed border-black/15 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink-900"><Tag className="h-4 w-4 text-flame-500" />Have an offer code?</p>
        <div className="mt-3 flex gap-2">
          <Input value={couponText} onChange={(e) => setCouponText(e.target.value.toUpperCase())} placeholder="e.g. MONSOON10" aria-label="Offer code" invalid={!!couponError} />
          <Button variant="dark" onClick={applyCoupon}>Apply</Button>
        </div>
        {couponError && <p className="mt-2 text-[13px] font-medium text-red-600">{couponError}</p>}
        {input.coupon && !couponError && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-700"><CircleCheck className="h-4 w-4" />{input.coupon} applied</p>}
        <p className="mt-2 text-xs text-mist-500">Current offers are on the <Link to="/offers" className="link">offers page</Link>.</p>
      </div>
    </>
  );
}

function StepContact({ contact, setContact, referral, setReferral, referralInfo, errors }: { contact: ContactInput & { consent: boolean }; setContact: (c: ContactInput & { consent: boolean }) => void; referral: string; setReferral: (v: string) => void; referralInfo: ReferralLookup | null; errors: Record<string, string> }) {
  const set = (patch: Partial<ContactInput & { consent: boolean }>) => setContact({ ...contact, ...patch });
  const owner = useDB((s) => s.settings.ownerName);
  return (
    <>
      <StepTitle title="Where should we send it?" text="Your itemised estimate opens on the next screen, and a copy goes to your WhatsApp." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" htmlFor="c-name" error={errors.name}>
          <Input id="c-name" autoComplete="name" value={contact.name} onChange={(e) => set({ name: e.target.value })} invalid={!!errors.name} />
        </Field>
        <Field label="WhatsApp number" htmlFor="c-phone" error={errors.phone}>
          <Input id="c-phone" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={contact.phone} onChange={(e) => set({ phone: e.target.value })} invalid={!!errors.phone} />
        </Field>
        <Field label="Email" htmlFor="c-email" optional error={errors.email}>
          <Input id="c-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => set({ email: e.target.value })} invalid={!!errors.email} />
        </Field>
        <Field label="Address or landmark" htmlFor="c-addr" optional>
          <Input id="c-addr" autoComplete="street-address" value={contact.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field className="sm:col-span-2" label="Anything else we should know?" htmlFor="c-msg" optional>
          <Textarea id="c-msg" rows={3} value={contact.message} onChange={(e) => set({ message: e.target.value })} placeholder="Best time to call, access to the site, existing equipment…" />
        </Field>
        <Field
          label="Referral code"
          htmlFor="c-ref"
          optional
          hint={referralInfo?.valid ? <span className="font-medium text-emerald-700">{referralInfo.name}’s code: {referralInfo.offer} off is in your price.</span> : 'From a friend who used us before.'}
          error={referral.trim() && referralInfo && !referralInfo.valid ? 'We could not find that code. Check it with your friend.' : undefined}
        >
          <Input id="c-ref" value={referral} onChange={(e) => setReferral(e.target.value.toUpperCase())} />
        </Field>
      </div>
      <Checkbox className="mt-6" id="c-consent" checked={contact.consent} onChange={(v) => set({ consent: v })} label="Contact me on WhatsApp and phone about this estimate" description="We never share your number or send promotions without asking." />
      {errors.consent && <p className="mt-2 text-[13px] font-medium text-red-600">{errors.consent}</p>}
      <div className="mt-6 grid gap-3 rounded-2xl bg-mist-50 p-4 sm:grid-cols-3">
        {[
          [MessageCircle, 'Instant copy', 'On your WhatsApp, with a link to the PDF'],
          [PhoneCall, `${owner} calls you`, 'During working hours, to fix a visit'],
          [Lock, 'Private link', 'Only you can see your estimate'],
        ].map(([Icon, t, d]) => {
          const I = Icon as typeof MessageCircle;
          return (
            <div key={t as string} className="flex gap-3">
              <I className="mt-0.5 h-5 w-5 shrink-0 text-flame-500" />
              <div className="text-sm"><p className="font-semibold text-ink-900">{t as string}</p><p className="text-mist-500">{d as string}</p></div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Colours for the breakdown bar. Each group is also named with its amount, so colour is never the only cue. */
const GROUP_COLOR: Record<LineGroupId, string> = {
  equipment: '#0B2D36',
  materials: 'rgb(var(--accent-500))',
  labour: 'rgb(var(--accent-300))',
  travel: '#aeaeb2',
  other: '#d2d2d7',
};

/** Where the money goes: equipment, wiring and fittings, labour and travel, each item priced. */
export function Breakdown({ lines, subtotal, className }: { lines: EstimateResult['lines']; subtotal: number; className?: string }) {
  const groups = breakdown(lines);
  const [open, setOpen] = useState<LineGroupId | null>(null);
  if (!groups.length) return null;
  return (
    <div className={className}>
      <p className="text-[13px] font-semibold text-ink-950">Where the money goes</p>
      <div className="mt-3 flex h-2.5 gap-[2px] overflow-hidden rounded-full" aria-hidden>
        {groups.map((g) => (
          <span key={g.id} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(g.amount / Math.max(subtotal, 1)) * 100}%`, background: GROUP_COLOR[g.id] }} />
        ))}
      </div>
      <ul className="mt-4 divide-y divide-black/[0.06]">
        {groups.map((g) => {
          const isOpen = open === g.id;
          return (
            <li key={g.id}>
              <button type="button" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 py-3 text-left">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: GROUP_COLOR[g.id] }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium text-ink-950">{g.label}</span>
                  <span className="block truncate text-[12px] text-mist-500">{g.lines.length} item{g.lines.length > 1 ? 's' : ''} · {Math.round((g.amount / Math.max(subtotal, 1)) * 100)}%</span>
                </span>
                <span className="text-[14px] font-semibold tabular-nums">{formatINR(g.amount)}</span>
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-mist-400 transition', isOpen && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                    {g.lines.map((l, i) => (
                      <li key={l.key + i} className="flex items-baseline justify-between gap-3 pb-2.5 pl-5 text-[13px]">
                        <span className="min-w-0 text-ink-700">
                          {l.name}
                          <span className="block text-[12px] text-mist-500 tabular-nums">{formatNumber(l.qty)} {l.unit} × {formatINR(l.rate)}</span>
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

export function Summary({ input, result, tier, bare }: { input: EstimateInput; result: EstimateResult; tier: TierInfo; locked?: boolean; bare?: boolean }) {
  const sizeLabel = SIZE_LABELS[input.property.type][input.property.size];
  const ptype = PROPERTY_TYPES.find((t) => t.id === input.property.type)!.label;
  return (
    <div className={cn(!bare && 'overflow-hidden rounded-[32px] bg-white shadow-soft ring-1 ring-black/[0.04]')}>
      <div className={cn('relative overflow-hidden bg-ink-900 text-white', bare ? '-mx-6 -mt-5 px-6 py-6' : 'p-7')}>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(80% 90% at 100% 0%, rgb(var(--accent-500) / 0.28), transparent 70%)' }} />
        <div className="relative">
          <div className="flex items-center gap-3">
            <ServiceBadge service={input.service} size="sm" className="bg-white/10" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{result.summary}</p>
              <p className="truncate text-xs text-white/55">{ptype} · {sizeLabel} · {input.property.area || 'Area not set'}</p>
            </div>
          </div>
          <p className="mt-6 text-[12px] font-medium text-white/55">{tier.name} option · incl. GST, wiring and labour</p>
          <p className="mt-1 text-[2.35rem] font-semibold leading-none tracking-[-0.045em] tabular-nums">
            {result.total > 0 ? <><AnimatedINR value={result.low} /> <span className="text-white/35">–</span> <AnimatedINR value={result.high} /></> : <span className="text-white/40">Add items</span>}
          </p>
          {result.discount > 0 && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300"><Tag className="h-3.5 w-3.5" />{formatINR(result.discount)} off applied</p>}
        </div>
      </div>
      <div className={cn(bare ? 'pt-5' : 'p-7')}>
        {result.lines.length > 0 && <Breakdown lines={result.lines} subtotal={result.subtotal} />}
        {result.total > 0 && (
          <dl className="mt-4 space-y-1.5 border-t border-black/[0.06] pt-4 text-[13px]">
            <div className="flex justify-between text-mist-600"><dt>Subtotal</dt><dd className="tabular-nums">{formatINR(result.subtotal)}</dd></div>
            {result.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>{result.discountLabel?.split(':')[0] ?? 'Discount'}</dt><dd className="tabular-nums">-{formatINR(result.discount)}</dd></div>}
            <div className="flex justify-between text-mist-600"><dt>{result.gstIncluded ? 'GST (included)' : 'GST'}</dt><dd className="tabular-nums">{formatINR(result.gst)}</dd></div>
            <div className="flex justify-between pt-1 text-[15px] font-semibold text-ink-950"><dt>Estimated total</dt><dd className="tabular-nums">{formatINR(result.total)}</dd></div>
          </dl>
        )}
        {result.highlights.length > 0 && (
          <ul className="mt-6 space-y-2 border-t border-black/[0.06] pt-5 text-[13px]">
            {result.highlights.map((h) => (
              <li key={h} className="flex gap-2.5"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={3} />{h}</li>
            ))}
          </ul>
        )}
        {result.notes.length > 0 && (
          <div className="mt-5 space-y-2">
            {result.notes.map((n) => (
              <p key={n} className="flex gap-2 text-xs leading-relaxed text-mist-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{n}</p>
            ))}
          </div>
        )}
        <p className="mt-5 border-t border-black/[0.06] pt-4 text-xs text-mist-400">{SERVICE_NAMES[input.service]} · priced from our current rates</p>
      </div>
    </div>
  );
}
