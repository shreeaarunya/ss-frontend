import { useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash } from 'lucide-react';
import type { Coupon, Package, Tier } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle, usePricing } from '@/lib/hooks';
import { formatINR, formatRange } from '@/lib/utils';
import { estimate } from '@/lib/pricing/engine';
import { SERVICE_NAMES } from '@/lib/pricing/defaults';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Drawer } from '@/components/ui/Overlay';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Controls';
import { DataTable, NumberInput, PageHeader, Section } from '../ui';

function PackageRow({ p, onEdit }: { p: Package; onEdit: () => void }) {
  const ctx = usePricing();
  const upsert = useDB((s) => s.upsertPackage);
  const e = useMemo(() => estimate(p.input, ctx), [p.input, ctx]);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-mist-200 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-semibold">{p.name}{p.badge && <Badge tone="flame">{p.badge}</Badge>}</p>
        <p className="truncate text-sm text-mist-500">{SERVICE_NAMES[p.service]} · {e.summary}</p>
      </div>
      <p className="font-semibold tabular-nums">{formatRange(e.low, e.high)}</p>
      <div className="flex items-center gap-2">
        <Switch checked={p.active} onChange={(v) => upsert({ ...p, active: v })} />
        <button type="button" onClick={onEdit} className="rounded-lg p-1.5 text-mist-400 hover:bg-mist-100 hover:text-ink-900" aria-label={`Edit ${p.name}`}><Pencil className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export default function PackagesAdmin() {
  useTitle('Packages and offers');
  const state = useDB();
  const [pkg, setPkg] = useState<Package | null>(null);
  const [coupon, setCoupon] = useState<{ c: Coupon; original?: string } | null>(null);
  const [reward, setReward] = useState(state.settings.referralReward);

  return (
    <>
      <PageHeader title="Packages and offers" description="Ready packages on the website, offer codes for the estimator, and referral rewards." actions={<a href="/offers" target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium ring-1 ring-inset ring-black/[0.12] hover:bg-mist-50"><ExternalLink className="h-4 w-4" />View on website</a>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Packages" description="Prices are worked out live from your price list.">
          <div className="space-y-3">{state.packages.map((p) => <PackageRow key={p.id} p={p} onEdit={() => setPkg(structuredClone(p))} />)}</div>
        </Section>
        <div className="space-y-6">
          <Section title="Offer codes" actions={<Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setCoupon({ c: { code: '', label: '', type: 'percent', value: 10, maxDiscount: 1000, active: true } })}>New code</Button>} bodyClass="p-0">
            <DataTable
              className="rounded-none border-0"
              rows={state.coupons}
              rowKey={(c) => c.code}
              onRowClick={(c) => setCoupon({ c: { ...c }, original: c.code })}
              columns={[
                { key: 'c', header: 'Code', cell: (c) => <span className="font-mono font-bold">{c.code}</span> },
                { key: 'l', header: 'Offer', cell: (c) => <span className="text-mist-700">{c.label}</span> },
                { key: 'v', header: 'Value', cell: (c) => (c.type === 'percent' ? `${c.value}% (max ${formatINR(c.maxDiscount)})` : formatINR(c.value)) },
                { key: 'a', header: 'Status', cell: (c) => <Badge tone={c.active ? 'green' : 'neutral'} dot>{c.active ? 'Active' : 'Off'}</Badge> },
              ]}
            />
          </Section>
          <Section title="Referral reward" description="Shown on every customer’s private page and the packages page. Referred customers get the REFER500 code automatically.">
            <Textarea rows={3} value={reward} onChange={(e) => setReward(e.target.value)} />
            <Button className="mt-3" size="sm" variant="dark" disabled={reward === state.settings.referralReward} onClick={() => { state.updateSettings({ referralReward: reward }); toast({ title: 'Referral reward updated' }); }}>Save</Button>
          </Section>
        </div>
      </div>

      <Drawer open={!!pkg} onClose={() => setPkg(null)} title="Edit package" footer={pkg && <><Button variant="ghost" onClick={() => setPkg(null)}>Cancel</Button><Button onClick={() => { state.upsertPackage(pkg); setPkg(null); toast({ title: 'Package saved' }); }}>Save</Button></>}>
        {pkg && (
          <div className="grid gap-4">
            <Field label="Name" htmlFor="pk-n"><Input id="pk-n" value={pkg.name} onChange={(e) => setPkg({ ...pkg, name: e.target.value })} /></Field>
            <Field label="Description" htmlFor="pk-t"><Textarea id="pk-t" rows={3} value={pkg.tagline} onChange={(e) => setPkg({ ...pkg, tagline: e.target.value })} /></Field>
            <Field label="Badge" htmlFor="pk-b" optional hint="For example Most popular, Best value, Seasonal"><Input id="pk-b" value={pkg.badge ?? ''} onChange={(e) => setPkg({ ...pkg, badge: e.target.value || undefined })} /></Field>
            <Field label="Option"><Segmented full value={pkg.input.tier} onChange={(v: Tier) => setPkg({ ...pkg, input: { ...pkg.input, tier: v } })} options={(['good', 'better', 'best'] as Tier[]).map((t) => ({ value: t, label: state.estimator.tiers[t].name }))} /></Field>
            {pkg.service === 'cctv' && (
              <div className="grid grid-cols-3 gap-3">
                <Field label="Indoor" htmlFor="pk-i"><NumberInput id="pk-i" value={pkg.input.cctv.indoor} onChange={(v) => setPkg({ ...pkg, input: { ...pkg.input, cctv: { ...pkg.input.cctv, indoor: Math.max(0, Math.round(v)) } } })} /></Field>
                <Field label="Outdoor" htmlFor="pk-o"><NumberInput id="pk-o" value={pkg.input.cctv.outdoor} onChange={(v) => setPkg({ ...pkg, input: { ...pkg.input, cctv: { ...pkg.input.cctv, outdoor: Math.max(0, Math.round(v)) } } })} /></Field>
                <Field label="Days" htmlFor="pk-d"><NumberInput id="pk-d" value={pkg.input.cctv.days} onChange={(v) => setPkg({ ...pkg, input: { ...pkg.input, cctv: { ...pkg.input.cctv, days: Math.max(1, Math.round(v)) } } })} /></Field>
              </div>
            )}
            <Switch checked={pkg.active} onChange={(v) => setPkg({ ...pkg, active: v })} label="Show on the website" />
          </div>
        )}
      </Drawer>

      <Drawer open={!!coupon} onClose={() => setCoupon(null)} title={coupon?.original ? 'Edit offer code' : 'New offer code'} footer={coupon && <>
        {coupon.original && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash className="h-4 w-4" />} onClick={() => { state.deleteCoupon(coupon.original!); setCoupon(null); }}>Delete</Button>}
        <Button variant="ghost" onClick={() => setCoupon(null)}>Cancel</Button>
        <Button onClick={() => { if (!coupon.c.code.trim()) return toast({ tone: 'warning', title: 'Enter a code' }); state.upsertCoupon(coupon.c, coupon.original); setCoupon(null); toast({ title: 'Offer code saved' }); }}>Save</Button>
      </>}>
        {coupon && (
          <div className="grid gap-4">
            <Field label="Code" htmlFor="cp-c"><Input id="cp-c" className="font-mono uppercase" value={coupon.c.code} onChange={(e) => setCoupon({ ...coupon, c: { ...coupon.c, code: e.target.value.toUpperCase().replace(/\s/g, '') } })} /></Field>
            <Field label="What customers see" htmlFor="cp-l"><Input id="cp-l" value={coupon.c.label} onChange={(e) => setCoupon({ ...coupon, c: { ...coupon.c, label: e.target.value } })} /></Field>
            <Field label="Type" htmlFor="cp-t"><Select id="cp-t" value={coupon.c.type} onChange={(e) => setCoupon({ ...coupon, c: { ...coupon.c, type: e.target.value as Coupon['type'] } })} options={[{ value: 'percent', label: 'Percentage off' }, { value: 'flat', label: 'Flat amount off' }]} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={coupon.c.type === 'percent' ? 'Percent' : 'Amount'} htmlFor="cp-v"><NumberInput id="cp-v" suffix={coupon.c.type === 'percent' ? '%' : undefined} prefix={coupon.c.type === 'flat' ? '₹' : undefined} value={coupon.c.value} onChange={(v) => setCoupon({ ...coupon, c: { ...coupon.c, value: v } })} /></Field>
              <Field label="Maximum discount" htmlFor="cp-m"><NumberInput id="cp-m" prefix="₹" value={coupon.c.maxDiscount} onChange={(v) => setCoupon({ ...coupon, c: { ...coupon.c, maxDiscount: v } })} /></Field>
            </div>
            <Switch checked={coupon.c.active} onChange={(v) => setCoupon({ ...coupon, c: { ...coupon.c, active: v } })} label="Active" />
          </div>
        )}
      </Drawer>
    </>
  );
}
