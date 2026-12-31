import { useMemo, useState } from 'react';
import { Copy, Megaphone, Pencil, Plus, Trash } from 'lucide-react';
import type { PromoPlacement, PromoStyle, Promotion } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addDays, cn, formatDateTime, iso, uid } from '@/lib/utils';
import { promoStatus, type PromoStatus } from '@/data/site';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeTone } from '@/components/ui/Feedback';
import { Drawer } from '@/components/ui/Overlay';
import { Segmented } from '@/components/ui/Controls';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { PromoBanner, useNow } from '@/components/site/Promo';
import { PageHeader } from '../ui';
import { ImageField } from '../media';

const PLACEMENTS: { id: PromoPlacement; label: string; hint: string }[] = [
  { id: 'topbar', label: 'Strip above the menu', hint: 'A slim line on every page' },
  { id: 'hero', label: 'Home page banner', hint: 'A full-screen slide at the top of the home page' },
  { id: 'popup', label: 'Popup', hint: 'Once per visit, a few seconds after arriving' },
  { id: 'offers', label: 'Offers page', hint: 'A large banner on the Offers page' },
];

const STATUS: Record<PromoStatus, { label: string; tone: BadgeTone }> = {
  live: { label: 'Live now', tone: 'green' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  ended: { label: 'Ended', tone: 'neutral' },
  off: { label: 'Switched off', tone: 'neutral' },
};

const LINKS = [
  { value: '/estimate', label: 'Instant price (estimator)' },
  { value: '/offers', label: 'Offers page' },
  { value: '/services/cctv', label: 'CCTV page' },
  { value: '/services/electrical', label: 'Electrical page' },
  { value: '/services/security', label: 'Security page' },
  { value: '/contact', label: 'Contact page' },
  { value: 'custom', label: 'Another link…' },
];

/** ISO time to the value a datetime-local input expects, in local time. */
const toLocal = (s: string) => {
  const d = new Date(s);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : iso());

function blank(): Promotion {
  const now = new Date();
  return { id: '', title: '', subtitle: '', badge: 'Limited time', style: 'midnight', ctaLabel: 'Claim the offer', ctaLink: '/estimate', startsAt: iso(now), endsAt: iso(addDays(now, 7)), countdown: true, placements: ['topbar', 'hero', 'offers'], active: true, createdAt: iso(now) };
}

export default function PromotionsAdmin() {
  useTitle('Promotions');
  const promotions = useDB((s) => s.promotions);
  const coupons = useDB((s) => s.coupons);
  const upsert = useDB((s) => s.upsertPromotion);
  const remove = useDB((s) => s.deletePromotion);
  const now = useNow(30000);
  const [edit, setEdit] = useState<Promotion | null>(null);
  const [customLink, setCustomLink] = useState(false);

  const sorted = useMemo(() => {
    const order: Record<PromoStatus, number> = { live: 0, scheduled: 1, off: 2, ended: 3 };
    return [...promotions].sort((a, b) => order[promoStatus(a, now)] - order[promoStatus(b, now)] || b.createdAt.localeCompare(a.createdAt));
  }, [promotions, now]);

  const open = (p: Promotion) => {
    setCustomLink(!LINKS.some((l) => l.value !== 'custom' && p.ctaLink.split('?')[0] === l.value));
    setEdit(structuredClone(p));
  };

  const save = () => {
    if (!edit) return;
    if (!edit.title.trim()) return toast({ tone: 'warning', title: 'Give the promotion a headline' });
    if (!edit.placements.length) return toast({ tone: 'warning', title: 'Choose where it should appear' });
    if (new Date(edit.endsAt) <= new Date(edit.startsAt)) return toast({ tone: 'warning', title: 'The end must be after the start' });
    let link = edit.ctaLink || '/estimate';
    if (edit.coupon && link.startsWith('/estimate') && !link.includes('coupon=')) link = `/estimate?coupon=${edit.coupon}`;
    upsert({ ...edit, ctaLink: link, id: edit.id || uid('pr_') });
    setEdit(null);
    toast({ title: 'Promotion saved', description: promoStatus({ ...edit, active: edit.active }) === 'live' ? 'It is live on the website now.' : 'It goes live automatically at the start time.' });
  };

  return (
    <>
      <PageHeader
        title="Promotions"
        hint="Sale banners and offers. Schedule them and they switch on and off by themselves."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => open(blank())}>New promotion</Button>}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:mb-6 xl:grid-cols-4">
        {PLACEMENTS.map((p) => {
          const n = promotions.filter((x) => x.placements.includes(p.id) && promoStatus(x, now) === 'live').length;
          return (
            <div key={p.id} className="flex flex-col rounded-2xl border border-ink-900/[0.08] bg-white p-4">
              <p className="text-[15px] sm:text-sm font-semibold">{p.label}</p>
              <p className="mt-0.5 text-[13px] text-ink-500">{p.hint}</p>
              <p className={cn('mt-auto pt-2.5 text-[13px] font-medium', n ? 'text-emerald-700' : 'text-ink-500')}>{n ? `${n} live` : 'Nothing live'}</p>
            </div>
          );
        })}
      </div>

      {sorted.length === 0 ? (
        <div className="grid place-items-center rounded-[28px] border-2 border-dashed border-black/10 px-6 py-16 text-center">
          <Megaphone className="h-8 w-8 text-ink-500" />
          <p className="mt-3 font-semibold">No promotions yet</p>
          <p className="mt-1 max-w-sm text-[15px] sm:text-sm text-ink-500">Create a sale banner for festivals, the monsoon season or a new product.</p>
          <Button className="mt-5" icon={<Plus className="h-4 w-4" />} onClick={() => open(blank())}>New promotion</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((p) => {
            const st = promoStatus(p, now);
            return (
              <div key={p.id} className="grid gap-4 rounded-2xl border border-ink-900/[0.08] bg-white p-3 sm:gap-5 sm:p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
                <div className={cn(st !== 'live' && 'opacity-60 grayscale-[30%]')}>
                  <PromoBanner promo={p} compact />
                </div>
                <div className="px-2 pb-2 lg:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATUS[st].tone} dot>{STATUS[st].label}</Badge>
                    {p.coupon && <Badge tone="flame">{p.coupon}</Badge>}
                  </div>
                  <p className="mt-3 text-[13px] text-ink-500">{formatDateTime(p.startsAt)} to {formatDateTime(p.endsAt)}</p>
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    {p.placements.map((pl) => <span key={pl} className="rounded-full bg-mist-100 px-2.5 py-1 text-[12px] font-medium text-ink-700">{PLACEMENTS.find((x) => x.id === pl)?.label}</span>)}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => open(p)}>Edit</Button>
                    <Button size="sm" variant="ghost" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => { upsert({ ...structuredClone(p), id: uid('pr_'), title: `${p.title} (copy)`, active: false, createdAt: iso() }); toast({ title: 'Copy created', description: 'It is switched off until you edit it.' }); }}>Duplicate</Button>
                    <Switch checked={p.active} onChange={(v) => upsert({ ...p, active: v })} label="On" name={`Show ${p.title}`} className="ml-auto items-center" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer open={!!edit} onClose={() => setEdit(null)} size="xl" title={edit?.id ? 'Edit promotion' : 'New promotion'} description="The preview updates as you type." footer={edit && <>
        {edit.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash className="h-4 w-4" />} onClick={() => { remove(edit.id); setEdit(null); toast({ title: 'Promotion deleted' }); }}>Delete</Button>}
        <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
        <Button onClick={save}>Save</Button>
      </>}>
        {edit && (
          <div className="grid gap-6">
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-500">Preview</p>
              <PromoBanner promo={{ ...edit, title: edit.title || 'Your headline', subtitle: edit.subtitle || 'A line about the offer.' }} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Headline" htmlFor="pr-t" className="sm:col-span-2"><Input id="pr-t" placeholder="e.g. Diwali lights sale" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
              <Field label="Details" htmlFor="pr-s" className="sm:col-span-2"><Textarea id="pr-s" rows={2} placeholder="e.g. 15% off decorative lighting and inverter installation this week." value={edit.subtitle} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></Field>
              <Field label="Small label" htmlFor="pr-b" optional hint="e.g. Festive offer, Limited time"><Input id="pr-b" value={edit.badge} onChange={(e) => setEdit({ ...edit, badge: e.target.value })} /></Field>
              <Field label="Look">
                <Segmented full value={edit.style} onChange={(v: PromoStyle) => setEdit({ ...edit, style: v })} options={[{ value: 'midnight', label: 'Dark' }, { value: 'accent', label: 'Bright' }, { value: 'light', label: 'Light' }]} />
              </Field>
            </div>
            <div>
              <p className="mb-2 text-[15px] sm:text-sm font-medium text-ink-900">Banner photo</p>
              <ImageField value={edit.image} onChange={(image) => setEdit({ ...edit, image })} aspect="aspect-[21/9]" empty="Add a banner photo" hint="Optional. A photo sits behind the text with a dark fade so it stays readable." />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button text" htmlFor="pr-cl"><Input id="pr-cl" value={edit.ctaLabel} onChange={(e) => setEdit({ ...edit, ctaLabel: e.target.value })} /></Field>
              <Field label="Button opens" htmlFor="pr-ln">
                <Select id="pr-ln" value={customLink ? 'custom' : edit.ctaLink.split('?')[0]} onChange={(e) => { if (e.target.value === 'custom') { setCustomLink(true); } else { setCustomLink(false); setEdit({ ...edit, ctaLink: e.target.value }); } }} options={LINKS} />
              </Field>
              {customLink && <Field label="Link" htmlFor="pr-lc" className="sm:col-span-2" hint="A page on your site like /offers, or a full address like https://…"><Input id="pr-lc" value={edit.ctaLink} onChange={(e) => setEdit({ ...edit, ctaLink: e.target.value })} /></Field>}
              <Field label="Offer code" htmlFor="pr-cp" hint="Applied automatically when the customer opens the estimator from this banner.">
                <Select id="pr-cp" value={edit.coupon ?? ''} onChange={(e) => setEdit({ ...edit, coupon: e.target.value || undefined, ctaLink: e.target.value && edit.ctaLink.startsWith('/estimate') ? `/estimate?coupon=${e.target.value}` : edit.ctaLink.split('?')[0] })} options={[{ value: '', label: 'No code' }, ...coupons.filter((c) => c.active).map((c) => ({ value: c.code, label: `${c.code} · ${c.label}` }))]} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts" htmlFor="pr-st"><Input id="pr-st" type="datetime-local" value={toLocal(edit.startsAt)} onChange={(e) => setEdit({ ...edit, startsAt: fromLocal(e.target.value) })} /></Field>
              <Field label="Ends" htmlFor="pr-en"><Input id="pr-en" type="datetime-local" value={toLocal(edit.endsAt)} onChange={(e) => setEdit({ ...edit, endsAt: fromLocal(e.target.value) })} /></Field>
            </div>
            <Switch checked={edit.countdown} onChange={(v) => setEdit({ ...edit, countdown: v })} label="Show a countdown" description="A ticking timer to the end of the offer creates urgency." />
            <div>
              <p className="mb-2 text-[15px] sm:text-sm font-medium text-ink-900">Where it appears</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {PLACEMENTS.map((pl) => {
                  const on = edit.placements.includes(pl.id);
                  return (
                    <button key={pl.id} type="button" aria-pressed={on} onClick={() => setEdit({ ...edit, placements: on ? edit.placements.filter((x) => x !== pl.id) : [...edit.placements, pl.id] })} className={cn('rounded-2xl border p-3 text-left transition', on ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-900/[0.12] hover:border-ink-900/30')}>
                      <p className="text-[15px] sm:text-sm font-semibold">{pl.label}</p>
                      <p className={cn('mt-0.5 text-[12px]', on ? 'text-ink-200' : 'text-ink-500')}>{pl.hint}</p>
                    </button>
                  );
                })}
              </div>
            </div>
            <Switch checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Switched on" description="Turn off to pause it without deleting." />
          </div>
        )}
      </Drawer>
    </>
  );
}
