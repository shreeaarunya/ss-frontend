// Build your own CCTV package: pick the system and the cameras, and every connector, box and metre of
// cable follows. Quantities come from lib/pricing/kit.ts and prices from the pricing engine, so this
// page, the quotation and the server always show the same package.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, ChevronDown, ChevronUp, Info, Minus, Plus, RotateCcw, Tag } from 'lucide-react';
import type { CctvKitInput, CctvSystem, EstimateInput, EstimateResult, SizeId } from '@/types';
import { estimate, findItem, type PricingContext } from '@/lib/pricing/engine';
import { defaultInput } from '@/lib/pricing/defaults';
import {
  bulletCount, CABLE_RUN, cableMetres, changeKit, CHANNELS, channelsFor, defaultKit, disksFor, KIT_EXTRAS, kitHighlights, kitRows, MAX_CAMERAS, normaliseKit,
  pricedKitGroups, recordingDays, RESOLUTIONS, suggestedDisk, switchSystem, type KitGroup, type PricedKitRow,
} from '@/lib/pricing/kit';
import { useMediaQuery, usePricing } from '@/lib/hooks';
import { getReferral, getSource } from '@/lib/source';
import { withWelcomeOffer } from '@/lib/referrals';
import { lookupReferral, submitEstimate, type ReferralLookup } from '@/lib/actions';
import { packageEnquiryText } from '@/lib/messages';
import { cn, formatINR, formatNumber, isEmail, normalizePhone, plural, waLink } from '@/lib/utils';
import { useDB, type ContactInput } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { PHOTOS, WORK } from '@/data/photos';
import { Button, ButtonA } from '@/components/ui/Button';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/Field';
import { Chip, Segmented, Slider, Stepper } from '@/components/ui/Controls';
import { AnimatedINR } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';
import { Media } from '@/components/ui/Media';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SoftBackdrop } from '@/components/brand/Art';
import { MoreDetails } from '@/components/site/ContactBits';
import { useFormCheck } from '@/lib/form';

// ---- what is remembered while the visitor looks around ------------------------------------------

const KEY = 'ss-cctv-package';
interface Saved {
  kit: CctvKitInput;
  area: string;
}

function readSaved(): Saved | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    return v?.kit ? { kit: normaliseKit(v.kit), area: String(v.area ?? '') } : null;
  } catch {
    return null;
  }
}

function inputFor(kit: CctvKitInput, area: string, coupon?: string): EstimateInput {
  const base = defaultInput('cctv');
  const outdoor = bulletCount(kit);
  return { ...base, property: { ...base.property, area }, cctv: { ...base.cctv, indoor: kit.cameras - outdoor, outdoor }, kit, ...(coupon ? { coupon } : {}) };
}

// ---- wording ------------------------------------------------------------------------------------

const SYSTEMS: { id: CctvSystem; title: string; image: string; focus: string; points: string[] }[] = [
  { id: 'analog', title: 'Analog CCTV camera system', image: PHOTOS.cctvBullet, focus: 'object-[50%_62%]', points: ['Up to 6 MP picture', 'Records on a DVR over CCTV cable', 'The most affordable way to start'] },
  { id: 'ip', title: 'IP CCTV camera system', image: PHOTOS.cctvFacade, focus: 'object-[50%_36%]', points: ['Up to 8 MP picture, 4K', 'Power and video on one Cat6 cable', 'Colour at night, with sound'] },
];
const RES_HINT: Record<number, string> = { 2: 'Full HD', 4: 'Clearer faces', 5: 'Finer detail', 6: 'Wide areas', 8: '4K, the sharpest' };
const COUNTS = [2, 4, 8, 16, 32];
const RUNS: { size: SizeId; label: string }[] = [
  { size: 's', label: 'Flat or small shop' },
  { size: 'm', label: 'House' },
  { size: 'l', label: 'Large house' },
  { size: 'xl', label: 'School or hotel' },
];
const GROUP_COLOR: Record<KitGroup, string> = { main: '#0B2D36', accessory: 'rgb(var(--accent-500))', extra: '#6F8C93', installation: 'rgb(var(--accent-300))' };

const rateText = (rate: number, unit: string) => (unit === 'pc' ? `${formatINR(rate)} each` : unit === 'job' ? formatINR(rate) : `${formatINR(rate)} per ${unit}`);

// ---- building blocks ----------------------------------------------------------------------------

function Step({ n, id, title, text, children }: { n: number; id?: string; title: string; text: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-[26px] bg-white p-5 shadow-soft ring-1 ring-ink-900/[0.05] sm:rounded-[32px] sm:p-10">
      <div className="flex items-start gap-3.5 sm:gap-5">
        <span className="w-6 shrink-0 font-serif text-[40px] italic leading-[0.9] text-flame-600 sm:w-8 sm:text-[46px]" aria-hidden>{n}</span>
        <div>
          <h2 className="text-[23px] font-semibold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[26px]">{title}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-ink-600">{text}</p>
        </div>
      </div>
      <div className="mt-6 sm:mt-8">{children}</div>
    </section>
  );
}

function Label({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-col gap-x-6 gap-y-0.5 sm:flex-row sm:items-baseline sm:justify-between">
      <p className="shrink-0 text-[17px] font-semibold tracking-[-0.015em] text-ink-950 sm:text-[15px]">{children}</p>
      {aside && <p className="text-[14px] leading-snug text-ink-500 sm:text-right sm:text-[13px]">{aside}</p>}
    </div>
  );
}

function Choice({ active, disabled, onClick, title, sub, badge }: { active: boolean; disabled?: boolean; onClick: () => void; title: ReactNode; sub: ReactNode; badge?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative flex min-h-[84px] flex-col items-start justify-center rounded-2xl px-3.5 py-3 text-left ring-inset transition duration-200 sm:px-4 sm:py-3.5',
        active ? 'bg-flame-50 ring-2 ring-flame-500' : disabled ? 'pointer-events-none bg-mist-50 ring-1 ring-ink-900/[0.06]' : 'bg-white ring-1 ring-ink-900/[0.1] hover:ring-ink-900/30',
      )}
    >
      {badge && <span className="absolute -top-2.5 left-3.5 rounded-full bg-flame-500 px-2 py-0.5 text-[12px] font-semibold leading-tight text-ink-950">{badge}</span>}
      <span className={cn('text-[19px] font-semibold tracking-[-0.03em]', disabled ? 'text-ink-300' : 'text-ink-950')}>{title}</span>
      <span className={cn('mt-0.5 text-[13px] leading-snug', disabled ? 'text-ink-400' : 'text-ink-500')}>{sub}</span>
    </button>
  );
}

/** Every channel of the recorder: which ones are used, and by what kind of camera, and how many are left. */
function ChannelMap({ kit }: { kit: CctvKitInput }) {
  const free = kit.channels - kit.cameras;
  const domes = kit.cameras - kit.bullets;
  return (
    <div className="rounded-[22px] bg-mist-50 p-4 ring-1 ring-ink-900/[0.05] sm:rounded-3xl sm:p-6">
      <div className={cn('grid gap-1.5 sm:gap-2', kit.channels <= 4 ? 'grid-cols-4' : kit.channels === 8 ? 'grid-cols-4 sm:grid-cols-8' : 'grid-cols-8 sm:grid-cols-[repeat(16,minmax(0,1fr))]')} aria-hidden>
        {Array.from({ length: kit.channels }, (_, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.22, delay: Math.min(i * 0.012, 0.2) }}
            className={cn(
              'grid place-items-center rounded-lg text-[12px] font-semibold tabular-nums transition-colors duration-300 sm:rounded-xl',
              kit.channels <= 8 ? 'h-11 sm:h-12' : 'h-8 sm:h-9',
              i < kit.bullets ? 'bg-ink-900 text-white/80' : i < kit.cameras ? 'bg-flame-400 text-ink-950/80' : 'border border-dashed border-ink-900/25 text-ink-400',
            )}
          >
            {i + 1}
          </motion.span>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-ink-600 sm:text-[13px]">
        {kit.bullets > 0 && <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[3px] bg-ink-900" />{kit.bullets} bullet</span>}
        {domes > 0 && <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[3px] bg-flame-400" />{domes} dome</span>}
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[3px] border border-dashed border-ink-900/40" />{free > 0 ? `${plural(free, 'channel')} free for later` : 'No channels free'}</span>
      </p>
    </div>
  );
}

function PartRow({ row, onQty }: { row: PricedKitRow; onQty: (qty: number) => void }) {
  const removed = row.qty === 0;
  const changed = row.group === 'accessory' && row.qty !== row.auto;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 py-4 sm:grid-cols-[minmax(0,1fr)_132px_92px]">
      <div className="min-w-0">
        <p className={cn('text-[15px] font-medium leading-snug', removed ? 'text-ink-400 line-through' : 'text-ink-950')}>{row.name}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-500">
          {!row.adjustable && <span className="sm:hidden">{formatNumber(row.qty)}{row.unit === 'pc' || row.unit === 'job' ? '' : ` ${row.unit}`} × </span>}
          {row.rate === undefined ? 'Price on request' : rateText(row.rate, row.unit)}
          {row.detail && ` · ${row.detail}`}
        </p>
        {changed && (
          <button type="button" onClick={() => onQty(row.auto)} className="mt-0.5 inline-flex min-h-[40px] items-center gap-1.5 text-left text-[14px] font-semibold leading-snug text-flame-700 hover:underline sm:text-[13px] lg:min-h-0">
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            {removed ? `Add back the ${row.auto} you need` : `Go back to the recommended ${row.auto}`}
          </button>
        )}
      </div>
      <p className={cn('self-start text-right text-[15px] font-semibold tabular-nums sm:order-last sm:self-center', removed ? 'text-ink-400' : 'text-ink-950')}>{row.rate === undefined ? 'On request' : formatINR(row.amount)}</p>
      {row.adjustable ? (
        <div className="col-span-2 sm:col-span-1 sm:justify-self-center">
          <Stepper size="sm" value={row.qty} max={500} step={row.unit === 'm' ? 5 : 1} onChange={onQty} label={row.name} />
        </div>
      ) : (
        <span className="hidden justify-self-center text-sm font-semibold tabular-nums text-ink-900 sm:block">{formatNumber(row.qty)}{row.unit === 'pc' || row.unit === 'job' ? '' : ` ${row.unit}`}</span>
      )}
    </li>
  );
}

type Groups = ReturnType<typeof pricedKitGroups>;

/** Items of one kind with their subtotal. On phones a group opens with a tap, so the list stays short. */
function PartGroup({ group: g, onQty, note, className }: { group: Groups[number]; onQty: (row: PricedKitRow, qty: number) => void; note?: string; className?: string }) {
  const wide = useMediaQuery('(min-width: 640px)');
  const [open, setOpen] = useState(g.id === 'main' || g.id === 'extra');
  const shown = wide || open;
  const head = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold leading-snug tracking-[-0.02em] text-ink-950">{g.label}</span>
        <span className="mt-0.5 block text-[14px] font-normal leading-snug tracking-normal text-ink-500 sm:text-[13px]">{wide ? g.hint : plural(g.rows.filter((r) => r.qty > 0).length, 'item')}</span>
      </span>
      <span className="shrink-0 text-[17px] font-semibold tabular-nums tracking-[-0.02em] text-ink-950">{formatINR(g.amount)}</span>
    </>
  );
  return (
    <div className={className}>
      <h3 className={cn('border-b', shown ? 'border-ink-900/10' : 'border-transparent')}>
        {wide
          ? <span className="flex items-end justify-between gap-4 pb-3">{head}</span>
          : <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-[64px] w-full items-center gap-3 pb-2.5 text-left">{head}<ChevronDown className={cn('h-[18px] w-[18px] shrink-0 text-ink-400 transition', open && 'rotate-180')} /></button>}
      </h3>
      {shown && (
        <ul className="divide-y divide-ink-900/[0.06]">
          {g.rows.map((r) => <PartRow key={r.key} row={r} onQty={(v) => onQty(r, v)} />)}
          {note && <li className="py-4 text-[14px] text-ink-500 sm:text-[13px]">{note}</li>}
        </ul>
      )}
    </div>
  );
}

function Totals({ result, groups }: { result: EstimateResult; groups: Groups }) {
  const installation = groups.find((g) => g.id === 'installation')!.amount;
  const row = (label: string, value: string, className?: string) => (
    <div className={cn('flex justify-between gap-4', className)}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
  );
  return (
    <dl className="space-y-2 text-[15px] text-ink-600">
      {row('Equipment and accessories', formatINR(result.subtotal - installation))}
      {row('Installation', formatINR(installation))}
      {result.discount > 0 && row(result.discountLabel?.split(':')[0] ?? 'Offer', `-${formatINR(result.discount)}`, 'font-medium text-emerald-700')}
      {row(result.gstIncluded ? 'GST (included)' : 'GST', formatINR(result.gst))}
    </dl>
  );
}

/** The live package beside the page on a computer: the total, where it goes and the two ways to send it. */
function PackagePanel({ kit, result, groups, onAsk, wa }: { kit: CctvKitInput; result: EstimateResult; groups: Groups; onAsk: () => void; wa: string }) {
  const shown = groups.filter((g) => g.amount > 0);
  return (
    <div className="overflow-hidden rounded-[32px] bg-white shadow-soft ring-1 ring-black/[0.04]">
      <div className="relative overflow-hidden bg-ink-900 px-7 pb-7 pt-6 text-white">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(80% 90% at 100% 0%, rgb(var(--accent-500) / 0.28), transparent 70%)' }} />
        <div className="relative">
          <p className="text-[13px] font-medium text-white/65">Your package</p>
          <p className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.02em]">{result.summary}</p>
          <p className="mt-5 text-[2.6rem] font-semibold leading-none tracking-[-0.05em]"><AnimatedINR value={result.total} /></p>
          <p className="mt-2 text-[13px] text-white/65">With cable, installation and GST</p>
          {result.discount > 0 && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300"><Tag className="h-3.5 w-3.5" />{formatINR(result.discount)} off applied</p>}
        </div>
      </div>
      <div className="px-7 pb-7 pt-6">
        <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" aria-hidden>
          {shown.map((g) => <span key={g.id} className="h-full transition-[width] duration-500" style={{ width: `${(g.amount / Math.max(result.subtotal, 1)) * 100}%`, background: GROUP_COLOR[g.id] }} />)}
        </div>
        <ul className="mt-4 space-y-2.5 text-[14px]">
          {shown.map((g) => (
            <li key={g.id} className="flex items-center gap-2.5 text-ink-700">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: GROUP_COLOR[g.id] }} />
              <span className="min-w-0 flex-1">{g.label}</span>
              <span className="font-semibold tabular-nums text-ink-950">{formatINR(g.amount)}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-5 space-y-2 border-t border-black/[0.06] pt-5 text-[13px] text-ink-600">
          {kitHighlights(kit).map((h) => <li key={h} className="flex gap-2.5"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={3} />{h}</li>)}
        </ul>
        <div className="mt-6 space-y-2.5">
          <Button variant="accent" size="lg" full onClick={onAsk} iconRight={<ArrowRight className="h-4 w-4" />}>Request a quotation</Button>
          <ButtonA variant="outline" size="lg" full href={wa} icon={<WhatsAppIcon className="h-[18px] w-[18px] text-[#15803d]" />}>Send on WhatsApp</ButtonA>
        </div>
        <button type="button" onClick={() => document.getElementById('package')?.scrollIntoView({ behavior: 'smooth' })} className="mt-4 block w-full text-center text-[13px] font-semibold text-ink-700 underline-offset-4 hover:underline">See every item and price</button>
      </div>
    </div>
  );
}

// ---- the page -----------------------------------------------------------------------------------

export default function CctvBuilderPage() {
  const ctx = usePricing();
  const areas = useDB((s) => s.areas);
  const coupons = useDB((s) => s.coupons);
  const settings = useDB((s) => s.settings);
  const loc = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [start] = useState<Saved>(() => {
    const given = (loc.state ?? null) as Partial<Saved> | null;
    if (given?.kit) return { kit: normaliseKit(given.kit), area: given.area ?? '' };
    const saved = readSaved();
    const system = params.get('system');
    const cameras = Number(params.get('cameras'));
    let kit = saved?.kit ?? defaultKit('analog');
    if ((system === 'ip' || system === 'analog') && kit.system !== system) kit = saved ? switchSystem(kit, system) : defaultKit(system);
    if (Number.isInteger(cameras) && cameras > 0) kit = changeKit(kit, { cameras });
    return { kit, area: saved?.area ?? '' };
  });
  const [kit, setKit] = useState(start.kit);
  const [area, setArea] = useState(start.area);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ kit, area }));
    } catch {
      // private window: the package just isn't remembered
    }
  }, [kit, area]);

  const change = (patch: Partial<CctvKitInput>) => setKit((k) => changeKit(k, patch));
  const setQty = (row: { key: string; auto: number; group: KitGroup }, qty: number) =>
    setKit((k) => {
      const field = row.group === 'extra' ? 'extras' : 'adjust';
      const next = { ...k[field] };
      const value = row.group === 'extra' ? qty : qty - row.auto;
      if (value === 0) delete next[row.key];
      else next[row.key] = value;
      return changeKit(k, { [field]: next });
    });

  // One box takes an offer code or a friend's referral code. A friend's link that brought the visitor
  // here still counts when they type an offer code instead.
  const program = useDB((s) => s.settings.referral);
  const [code, setCode] = useState(() => params.get('coupon')?.trim().toUpperCase() || getReferral());
  const coupon = coupons.find((c) => c.active && c.code === code.trim().toUpperCase())?.code;
  const friendCode = coupon ? getReferral() : code.trim();
  const [friend, setFriend] = useState<ReferralLookup | null>(null);
  useEffect(() => {
    if (!friendCode) {
      setFriend(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      lookupReferral(friendCode).then((r) => { if (live) setFriend(r); }).catch(() => { if (live) setFriend({ valid: false }); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [friendCode]);

  const input = useMemo(() => inputFor(kit, area, coupon), [kit, area, coupon]);
  const offer = useMemo(() => withWelcomeOffer(input, ctx, program, !!friend?.valid), [input, ctx, program, friend]);
  const result = useMemo(() => estimate(offer.input, offer.ctx), [offer]);
  const priceOf = (key: string) => findItem(ctx, key, input.tier);
  const groups = pricedKitGroups(kitRows(kit, ctx.config.kit), result.lines, priceOf);
  const from = useMemo(() => {
    const price = (c: PricingContext, system: CctvSystem) => estimate(inputFor(defaultKit(system), ''), c).total;
    return { analog: price(ctx, 'analog'), ip: price(ctx, 'ip') };
  }, [ctx]);

  const recommended = channelsFor(kit.cameras);
  const metres = cableMetres(kit);
  const look = kit.cameras === 1 && kit.look === 'both' ? 'bullet' : kit.look;
  const recorder = kit.system === 'ip' ? 'NVR' : 'DVR';
  const wa = waLink(settings.whatsapp, packageEnquiryText(result, groups, area, settings));
  const more = KIT_EXTRAS.filter((x) => x.systems.includes(kit.system) && !kit.extras[x.key]);

  // ---- sending it
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [contact, setContact] = useState<ContactInput & { consent: boolean }>({ name: '', phone: '', email: '', address: '', message: '', consent: false });
  const set = (patch: Partial<typeof contact>) => setContact({ ...contact, ...patch });
  const phone = normalizePhone(contact.phone);
  const { errors, ok } = useFormCheck({
    name: !contact.name.trim() && 'Please enter your name.',
    phone: !phone && 'Enter a 10-digit mobile number, like 98765 43210.',
    area: !area && 'Choose the area, so any travel is in your price.',
    email: !!contact.email?.trim() && !isEmail(contact.email) && 'Check the email address.',
    consent: !contact.consent && 'Please tick this, so we may contact you about the quotation.',
  });

  const features = useFeatures();
  const askEmail = emailFirst(features);
  const email = (
    <Field className={askEmail ? 'sm:col-span-2' : undefined} label="Email" htmlFor="kit-email" optional={askEmail} error={errors.email} hint={askEmail ? 'Your package and every update go here.' : undefined}>
      <Input id="kit-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => set({ email: e.target.value })} invalid={!!errors.email} />
    </Field>
  );
  const submit = () => {
    if (sending || !ok()) return;
    setSending(true);
    submitEstimate({ input, contact: { ...contact, phone: phone! }, source: getSource(), referral: friendCode || undefined, kind: 'package' })
      .then((lead) => {
        toast({ title: 'Your package is with us', description: `Reference ${lead.ref}` });
        navigate(`/q/${lead.token}?new=1`);
      })
      .catch((err: Error) => {
        setSending(false);
        toast({ tone: 'error', title: 'Your request was not sent', description: err.message });
      });
  };

  return (
    <div className="bg-mist-50">
      {/* header */}
      <section className="relative overflow-hidden">
        <SoftBackdrop />
        <div className="container-wide relative grid items-center gap-12 pb-6 pt-6 sm:pb-10 sm:pt-12 lg:grid-cols-[1.12fr_0.88fr] lg:pb-14 lg:pt-14">
          <div>
            <h1 className="title-1 text-ink-950">Build your own <em className="accent">CCTV system.</em></h1>
            <p className="lede mt-3 max-w-xl text-ink-600 sm:mt-5">Choose the cameras and the recorder. We work out every accessory and metre of cable, and show what each one costs.</p>
            <p className="mt-2 text-[15px] text-ink-600 sm:mt-6">
              Not sure what you need? <Link to="/estimate?service=cctv" className="link inline-flex min-h-[44px] items-center sm:min-h-0">Answer a few questions instead</Link>
            </p>
          </div>
          <div className="relative hidden aspect-[16/10] overflow-hidden rounded-[36px] shadow-lift lg:block">
            <Media src={WORK.mountCeiling} alt={`${settings.ownerName} fixing a camera under a balcony`} eager className="absolute inset-0 h-full w-full" imgClassName="object-[50%_22%]" />
          </div>
        </div>
      </section>

      <div className="container-wide grid gap-6 pb-36 max-sm:px-3 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:pb-24">
        <div className="min-w-0 space-y-3.5 sm:space-y-6">
          <Step n={1} title="Choose your system" text="Both record day and night and open on your phone. The difference is the picture and the wiring.">
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4" role="radiogroup" aria-label="CCTV system">
              {SYSTEMS.map((s) => {
                const active = kit.system === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setKit((k) => switchSystem(k, s.id))}
                    className={cn('group overflow-hidden rounded-[22px] text-left transition duration-300 sm:rounded-[26px]', active ? 'bg-flame-50 shadow-[0_0_0_2px_rgb(var(--accent-500))]' : 'bg-white shadow-[0_0_0_1px_rgb(11_45_54/0.1)] hover:shadow-[0_0_0_1px_rgb(11_45_54/0.3)]')}
                  >
                    <span className="relative block aspect-[16/7] overflow-hidden sm:aspect-[16/10]">
                      <Media src={s.image} alt="" eager sizes="(min-width: 1024px) 440px, (min-width: 640px) 50vw, 100vw" className="absolute inset-0 h-full w-full" imgClassName={cn('transition-transform duration-700 group-hover:scale-[1.04]', s.focus)} />
                      <span className={cn('absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full transition', active ? 'bg-flame-500 text-ink-950' : 'bg-white/85 text-transparent')}><Check className="h-4 w-4" strokeWidth={3} /></span>
                    </span>
                    <span className="block p-4 sm:p-5">
                      <span className="block text-[18px] font-semibold tracking-[-0.025em] text-ink-950">{s.title}</span>
                      <span className={cn('mt-2.5 block space-y-1.5 sm:mt-3', !active && 'max-sm:hidden')}>
                        {s.points.map((p) => <span key={p} className="flex gap-2 text-[14px] leading-snug text-ink-600"><Check className="mt-[3px] h-3.5 w-3.5 shrink-0 text-flame-600" strokeWidth={3} />{p}</span>)}
                      </span>
                      <span className="mt-2.5 block text-[14px] text-ink-500 sm:mt-4">4 cameras, installed: <span className="font-semibold text-ink-950 tabular-nums">{formatINR(from[s.id])}</span></span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Step>

          <Step n={2} title="Choose your cameras" text="One for every entrance, then the parking and anywhere you keep valuables.">
            <div className="rounded-[22px] bg-mist-50 p-4 ring-1 ring-ink-900/[0.05] sm:rounded-3xl sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="flex items-baseline gap-2.5">
                  <span className="text-[56px] font-semibold leading-none tracking-[-0.06em] text-ink-950 tabular-nums">{kit.cameras}</span>
                  <span className="text-[17px] font-medium text-ink-600">{kit.cameras === 1 ? 'camera' : 'cameras'}</span>
                </p>
                <div className="grid w-full grid-cols-5 gap-1.5 sm:w-auto sm:gap-2">
                  {COUNTS.map((c) => <Chip key={c} active={kit.cameras === c} onClick={() => change({ cameras: c })} className="min-w-0 justify-center !px-0 text-[16px] tabular-nums sm:min-w-[46px] lg:min-h-[40px]">{c}</Chip>)}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button type="button" onClick={() => change({ cameras: kit.cameras - 1 })} disabled={kit.cameras <= 1} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink-900 shadow-soft ring-1 ring-ink-900/10 transition hover:text-flame-700 disabled:opacity-40" aria-label="One camera fewer"><Minus className="h-[18px] w-[18px]" /></button>
                <Slider min={1} max={MAX_CAMERAS} value={kit.cameras} onChange={(v) => change({ cameras: v })} label="Number of cameras" valueText={plural(kit.cameras, 'camera')} />
                <button type="button" onClick={() => change({ cameras: kit.cameras + 1 })} disabled={kit.cameras >= MAX_CAMERAS} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink-900 shadow-soft ring-1 ring-ink-900/10 transition hover:text-flame-700 disabled:opacity-40" aria-label="One camera more"><Plus className="h-[18px] w-[18px]" /></button>
              </div>
            </div>

            <div className="mt-8">
              <Label>Resolution</Label>
              <div className={cn('grid grid-cols-2 gap-2.5 sm:grid-cols-4', RESOLUTIONS[kit.system].length === 5 && 'sm:grid-cols-5')} role="radiogroup" aria-label="Camera resolution">
                {RESOLUTIONS[kit.system].map((mp) => {
                  const bullet = priceOf(`cam.${kit.system}.${mp}.bullet`)?.rate;
                  const dome = priceOf(`cam.${kit.system}.${mp}.dome`)?.rate;
                  const rate = look === 'bullet' ? bullet : look === 'dome' ? dome : Math.min(bullet ?? Infinity, dome ?? Infinity);
                  return (
                    <Choice
                      key={mp}
                      active={kit.resolution === mp}
                      onClick={() => change({ resolution: mp })}
                      title={`${mp} MP`}
                      sub={<>{RES_HINT[mp]}<span className="mt-1 block font-medium tabular-nums text-ink-800">{rate !== undefined && Number.isFinite(rate) ? `${look === 'both' ? 'From ' : ''}${formatINR(rate)} each` : 'Price on request'}</span></>}
                    />
                  );
                })}
              </div>
            </div>

            <div className="mt-8">
              <Label aside="Bullets watch gates and long views. Domes suit rooms and entrances.">Camera type</Label>
              <Segmented full ariaLabel="Camera type" value={look} onChange={(v) => change({ look: v })} options={[{ value: 'bullet', label: 'Bullet' }, { value: 'dome', label: 'Dome' }, { value: 'both', label: 'Both' }]} />
              <AnimatePresence initial={false}>
                {look === 'both' && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                    <div className="grid gap-2.5 pt-3 sm:grid-cols-2">
                      <div className="flex items-center justify-between gap-4 rounded-2xl px-4 py-3 ring-1 ring-inset ring-ink-900/[0.1]">
                        <p className="font-medium text-ink-950">Bullet<span className="block text-[14px] font-normal text-ink-500">Outdoors</span></p>
                        <Stepper value={kit.bullets} min={1} max={kit.cameras - 1} onChange={(v) => change({ bullets: v })} label="bullet cameras" />
                      </div>
                      <div className="flex items-center justify-between gap-4 rounded-2xl px-4 py-3 ring-1 ring-inset ring-ink-900/[0.1]">
                        <p className="font-medium text-ink-950">Dome<span className="block text-[14px] font-normal text-ink-500">Indoors</span></p>
                        <Stepper value={kit.cameras - kit.bullets} min={1} max={kit.cameras - 1} onChange={(v) => change({ bullets: kit.cameras - v })} label="dome cameras" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Step>

          <Step n={3} title="Choose your recorder" text={`We pick the ${recorder} that fits your cameras. Go bigger if you plan to add more later.`}>
            <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-4" role="radiogroup" aria-label={`${recorder} channels`}>
              {CHANNELS.map((c) => (
                <Choice
                  key={c}
                  active={kit.channels === c}
                  disabled={c < kit.cameras}
                  onClick={() => change({ channels: c })}
                  badge={c === recommended ? 'Recommended' : undefined}
                  title={`${c} channel`}
                  sub={c < kit.cameras ? 'Too small' : c === kit.cameras ? 'Exactly full' : `Room for ${c - kit.cameras} more`}
                />
              ))}
            </div>
            <div className="mt-4"><ChannelMap key={kit.channels} kit={kit} /></div>

            <div className="mt-8">
              <Label aside="When it is full, it records over the oldest video.">Hard disk</Label>
              <div className={cn('grid grid-cols-2 gap-x-2.5 gap-y-4', kit.channels >= 16 ? 'sm:grid-cols-3' : 'sm:grid-cols-5')} role="radiogroup" aria-label="Hard disk">
                {disksFor(kit.channels).map((tb) => (
                  <Choice
                    key={tb}
                    active={kit.hdd === tb}
                    onClick={() => change({ hdd: tb })}
                    badge={tb === suggestedDisk(kit.cameras, kit.resolution) ? 'Recommended' : undefined}
                    title={`${tb} TB`}
                    sub={`${tb > 8 ? 'Two disks, about' : 'About'} ${plural(recordingDays({ ...kit, hdd: tb }), 'day')}`}
                  />
                ))}
                <Choice active={kit.hdd === 0} onClick={() => change({ hdd: 0 })} title="None" sub="I have a disk" />
              </div>
            </div>
          </Step>

          <Step n={4} title="Tell us about the site" text="This sets the cable and any travel. We measure the exact length when we visit.">
            <div className="grid gap-7 sm:gap-8 lg:grid-cols-[0.85fr_1.15fr]">
              <Field label="Area in Goa" htmlFor="kit-site-area" hint="Travel, if there is any, shows under installation.">
                <AreaPicker id="kit-site-area" areas={areas} value={area} onChange={setArea} />
              </Field>
              <div>
                <Label aside={<><span className="font-semibold text-ink-950 tabular-nums">{metres} m</span> in all</>}>Cable for each camera: {kit.cableRun} m</Label>
                <Slider min={CABLE_RUN.min} max={CABLE_RUN.max} value={kit.cableRun} onChange={(v) => change({ cableRun: v })} label="Average cable for each camera" valueText={`${kit.cableRun} metres`} />
                <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-1.5">
                  {RUNS.map((r) => <Chip key={r.size} active={kit.cableRun === ctx.config.cableRun[r.size]} onClick={() => change({ cableRun: ctx.config.cableRun[r.size] })} className="justify-center !px-2.5 sm:!px-4 lg:!px-3">{r.label}</Chip>)}
                </div>
              </div>
            </div>
          </Step>

          <Step n={5} id="package" title="Your complete package" text="Every item and its price. Change the accessories, and add or remove extras.">
            <div className="space-y-6 sm:space-y-9">
              {groups.filter((g) => g.id !== 'installation' && g.rows.length > 0).map((g) => <PartGroup key={g.id} group={g} onQty={setQty} />)}

              {more.length > 0 && (
                <div>
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-ink-950">Add to your package</h3>
                  <div className="mt-3 grid gap-2.5 sm:mt-4 sm:grid-cols-2">
                    {more.map((x) => {
                      const item = priceOf(x.key);
                      return (
                        <button key={x.key} type="button" onClick={() => setQty({ key: x.key, auto: 0, group: 'extra' }, x.start(kit))} className="group flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left ring-1 ring-inset ring-ink-900/[0.1] transition hover:ring-ink-900/30 sm:gap-4">
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-medium text-ink-950">{x.label}</span>
                            <span className="mt-0.5 block text-[13px] leading-snug text-ink-500">{item ? `${rateText(item.rate, item.unit)} · ` : ''}{x.hint}</span>
                          </span>
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-flame-50 text-flame-700 ring-1 ring-flame-200 transition group-hover:bg-flame-500 group-hover:text-ink-950"><Plus className="h-4 w-4" /></span>
                          <span className="sr-only">Add</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <PartGroup group={groups.find((g) => g.id === 'installation')!} onQty={setQty} note={area ? undefined : 'Choose your area in step 4 to see travel, if there is any.'} className="rounded-[22px] bg-mist-50 px-4 pb-1 pt-3 ring-1 ring-ink-900/[0.05] sm:rounded-3xl sm:px-6 sm:pt-5" />

              <div className="rounded-[22px] bg-ink-900 p-5 text-white sm:rounded-3xl sm:p-8">
                <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-8">
                  <div className="[&_dl]:text-white/70 [&_dl]:max-w-sm [&_.text-emerald-700]:text-emerald-300"><Totals result={result} groups={groups} /></div>
                  <div className="sm:text-right">
                    <p className="text-[14px] font-medium text-white/75">Package total, with GST</p>
                    <p className="mt-1 text-[2.6rem] font-semibold leading-none tracking-[-0.05em]"><AnimatedINR value={result.total} /></p>
                  </div>
                </div>
                <div className="mt-7 flex flex-col gap-2.5 border-t border-white/10 pt-6 sm:flex-row">
                  <Button variant="accent" size="lg" onClick={() => setAsking(true)} iconRight={<ArrowRight className="h-4 w-4" />}>Request a quotation</Button>
                  <ButtonA variant="glass" size="lg" href={wa} icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>Send on WhatsApp</ButtonA>
                </div>
              </div>
              <div className="space-y-2">
                {[...result.notes, 'No payment now. After a site visit you get the final quotation to accept online.'].map((t) => (
                  <p key={t} className="flex gap-2.5 text-[14px] leading-relaxed text-ink-500 sm:text-[13px]"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t}</p>
                ))}
              </div>
            </div>
          </Step>
        </div>

        <aside className="hidden lg:sticky lg:top-20 lg:block">
          <PackagePanel kit={kit} result={result} groups={groups} onAsk={() => setAsking(true)} wa={wa} />
        </aside>
      </div>

      {/* phone: the total stays in view */}
      <div className="glass-light fixed inset-x-0 bottom-0 z-40 border-t border-ink-900/[0.08] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <div className="container-wide flex items-center gap-2.5">
          <button type="button" onClick={() => document.getElementById('package')?.scrollIntoView({ behavior: 'smooth' })} className="min-w-0 flex-1 text-left" aria-label="See every item in the package">
            <span className="flex items-center gap-1 text-[13px] font-medium text-ink-500"><span className="truncate">{plural(kit.cameras, 'camera')}</span><ChevronUp className="h-4 w-4 shrink-0 text-flame-700" /></span>
            <span className="block truncate text-[22px] font-semibold leading-tight tracking-[-0.04em] text-ink-950 tabular-nums"><AnimatedINR value={result.total} /></span>
          </button>
          <ButtonA variant="whatsapp" className="h-[52px] w-[52px] shrink-0 !px-0" href={wa} aria-label="Send this package on WhatsApp"><WhatsAppIcon className="h-6 w-6" /></ButtonA>
          <Button variant="accent" className="h-[52px] shrink-0 !px-5" onClick={() => setAsking(true)}>Get a quote</Button>
        </div>
      </div>

      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="Request a quotation"
        description={`${result.summary}, ${formatINR(result.total)} with GST`}
        size="lg"
        footer={<><Button variant="outline" className="max-sm:hidden" onClick={() => setAsking(false)}>Keep editing</Button><Button variant="accent" loading={sending} onClick={submit} iconRight={<ArrowRight className="h-4 w-4" />}>Send my package</Button></>}
      >
        <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label="Your name" htmlFor="kit-name" error={errors.name}><Input id="kit-name" autoComplete="name" value={contact.name} onChange={(e) => set({ name: e.target.value })} invalid={!!errors.name} /></Field>
          <Field label="Mobile number" htmlFor="kit-phone" error={errors.phone} hint={features.whatsapp ? 'A copy goes here on WhatsApp.' : undefined}><Input id="kit-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={contact.phone} onChange={(e) => set({ phone: e.target.value })} invalid={!!errors.phone} /></Field>
          {askEmail && email}
          <Field className="sm:col-span-2" label="Area in Goa" htmlFor="kit-area" error={errors.area}><AreaPicker id="kit-area" areas={areas} value={area} onChange={setArea} invalid={!!errors.area} /></Field>
          <div className="sm:col-span-2">
            <Checkbox id="kit-consent" checked={contact.consent} onChange={(v) => set({ consent: v })} label="Contact me by phone, WhatsApp or email about this quotation" description="We never share your number or send promotions without asking." />
            {errors.consent && <p role="alert" className="mt-1 text-[14px] font-medium text-red-700">{errors.consent}</p>}
          </div>
          <MoreDetails className="sm:col-span-2" label={askEmail ? 'Add an address, note or code' : 'Add an address, email, note or code'} open={!!errors.email && !askEmail}>
          <Field label="Address or landmark" htmlFor="kit-addr"><Input id="kit-addr" autoComplete="street-address" value={contact.address} onChange={(e) => set({ address: e.target.value })} /></Field>
          {!askEmail && email}
          <Field
            label="Offer or referral code"
            className="sm:col-span-2"
            htmlFor="kit-code"
            error={code.trim() && !coupon && friend && !friend.valid ? 'We could not find that code.' : undefined}
          >
            <Input id="kit-code" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </Field>
          <Field className="sm:col-span-2" label="Anything else we should know?" htmlFor="kit-msg"><Textarea id="kit-msg" rows={2} value={contact.message} onChange={(e) => set({ message: e.target.value })} placeholder="Best time to call, existing cameras, where the recorder should go…" /></Field>
          </MoreDetails>
          {(coupon || friend?.valid) && <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-[15px] font-medium leading-snug text-emerald-900 ring-1 ring-emerald-200 sm:col-span-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={3} />{coupon ? `${coupon} is in your price.` : `${friend!.name}’s code: ${friend!.offer} off is in your price.`}</p>}
          <button type="submit" className="sr-only" aria-hidden tabIndex={-1}>Send</button>
        </form>
      </Modal>
    </div>
  );
}
