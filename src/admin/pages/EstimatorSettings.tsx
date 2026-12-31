import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Area, EstimatorConfig, ServiceId, SizeId, Tier } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { formatRange, uid } from '@/lib/utils';
import { estimateAllTiers } from '@/lib/pricing/engine';
import { DEFAULT_KIT_RULES, type KitRules } from '@/lib/pricing/kit';
import { DEFAULT_PACKAGES } from '@/data/content';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { NumberInput, PageHeader, SaveBar, Section } from '../ui';

const SIZE_NAMES: Record<SizeId, string> = { s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large' };
const SERVICES: ServiceId[] = ['cctv', 'electrical', 'security'];
const KIT_RULES: [keyof KitRules, string, string][] = [
  ['boxesPerCamera', 'Junction boxes', 'Per camera'],
  ['bncPerCamera', 'BNC connectors', 'Per analog camera'],
  ['dcPerCamera', 'DC connectors', 'Per analog camera'],
  ['rj45PerCamera', 'RJ45 connectors', 'Per IP camera'],
  ['spikeGuards', 'Spike guards', 'Per system'],
];

export default function EstimatorSettings() {
  useTitle('Estimator settings');
  const state = useDB();
  const [cfg, setCfg] = useState<EstimatorConfig>(() => structuredClone(state.estimator));
  const [areas, setAreas] = useState<Area[]>(() => structuredClone(state.areas));
  const dirty = JSON.stringify(cfg) !== JSON.stringify(state.estimator) || JSON.stringify(areas) !== JSON.stringify(state.areas);
  const set = (p: Partial<EstimatorConfig>) => setCfg({ ...cfg, ...p });
  const kit = cfg.kit ?? DEFAULT_KIT_RULES;
  const sample = useMemo(() => {
    const ctx = { items: state.priceItems, config: cfg, areas, coupons: state.coupons };
    // One sample job per service: a 4-camera house, an inverter, a smart door pack.
    return ['pk_home4', 'pk_inv1100', 'pk_door']
      .map((id) => DEFAULT_PACKAGES.find((p) => p.id === id))
      .filter((p) => p !== undefined)
      .map((p) => ({ name: p.name, all: estimateAllTiers(p.input, ctx) }));
  }, [cfg, areas, state.priceItems, state.coupons]);

  const save = () => {
    state.updateEstimator(cfg);
    state.setAreas(areas);
    toast({ title: 'Estimator updated', description: 'The website uses the new settings now.' });
  };

  return (
    <>
      <PageHeader
        title="Estimator settings"
        hint="The rules that turn a customer’s answers into a price. The rates themselves are in the price list."
      />
      <SaveBar show={dirty} onSave={save} onDiscard={() => { setCfg(structuredClone(state.estimator)); setAreas(structuredClone(state.areas)); }} />
      <div className="grid gap-5 pb-16 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5 sm:space-y-6">
          <Section title="Price range shown to customers" description="The estimate shows the total plus or minus this percentage, until the site visit confirms it.">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Range" htmlFor="es-r"><NumberInput id="es-r" suffix="± %" value={cfg.rangePercent} onChange={(v) => set({ rangePercent: Math.max(0, v) })} /></Field>
              <Field label="Site visit fee" htmlFor="es-v" hint="0 means free."><NumberInput id="es-v" prefix="₹" value={cfg.siteVisitFee} onChange={(v) => set({ siteVisitFee: Math.max(0, v) })} /></Field>
            </div>
          </Section>

          <Section title="GST" description="Decides how the rates in your price list are read.">
            <Switch checked={!!cfg.pricesIncludeGst} onChange={(v) => set({ pricesIncludeGst: v })} label="My rates already include GST" description={cfg.pricesIncludeGst ? 'Customers pay exactly the rate in the price list. The GST inside it is shown for their records.' : 'GST is added on top of every rate.'} />
            <p className="mt-3 text-[13px] text-ink-500">New estimates and quotations follow this. Quotations you already made keep their own setting.</p>
          </Section>

          <Section title="CCTV package builder" description="How many of each accessory the builder adds for the customer’s cameras. They can still change the quantities.">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {KIT_RULES.map(([key, label, hint]) => (
                <Field key={key} label={label} hint={hint} htmlFor={`es-k-${key}`}><NumberInput id={`es-k-${key}`} value={kit[key]} onChange={(v) => set({ kit: { ...kit, [key]: Math.max(0, Math.round(v)) } })} /></Field>
              ))}
            </div>
          </Section>

          <Section title="CCTV cabling" description="Average cable run per camera, by property size, plus extra for each additional floor and a slack allowance.">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {(['s', 'm', 'l', 'xl'] as SizeId[]).map((k) => (
                <Field key={k} label={SIZE_NAMES[k]} htmlFor={`es-c-${k}`}><NumberInput id={`es-c-${k}`} suffix="m" value={cfg.cableRun[k]} onChange={(v) => set({ cableRun: { ...cfg.cableRun, [k]: v } })} /></Field>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field label="Per extra floor" htmlFor="es-f"><NumberInput id="es-f" suffix="m" value={cfg.perFloorRun} onChange={(v) => set({ perFloorRun: v })} /></Field>
              <Field label="Slack" htmlFor="es-sl"><NumberInput id="es-sl" suffix="%" value={cfg.cableSlackPercent} onChange={(v) => set({ cableSlackPercent: v })} /></Field>
            </div>
          </Section>

          <Section title="Recording storage" description="Average bitrate per camera, used to size the hard disk for the days of recording the customer wants.">
            <div className="grid gap-4 sm:grid-cols-3">
              {(['good', 'better', 'best'] as Tier[]).map((t) => (
                <Field key={t} label={cfg.tiers[t].name} htmlFor={`es-b-${t}`}><NumberInput id={`es-b-${t}`} step={0.1} suffix="Mbps" value={cfg.bitrate[t]} onChange={(v) => set({ bitrate: { ...cfg.bitrate, [t]: v } })} /></Field>
              ))}
            </div>
          </Section>

          <Section title="Options shown to customers" description="Names, taglines and the points listed for each service.">
            <div className="grid gap-5 lg:grid-cols-3">
              {(['good', 'better', 'best'] as Tier[]).map((t) => (
                <div key={t} className="space-y-3 rounded-xl border border-ink-900/[0.1] p-4">
                  <Field label="Name" htmlFor={`es-tn-${t}`}><Input id={`es-tn-${t}`} value={cfg.tiers[t].name} onChange={(e) => set({ tiers: { ...cfg.tiers, [t]: { ...cfg.tiers[t], name: e.target.value } } })} /></Field>
                  <Field label="Tagline" htmlFor={`es-tt-${t}`}><Input id={`es-tt-${t}`} value={cfg.tiers[t].tagline} onChange={(e) => set({ tiers: { ...cfg.tiers, [t]: { ...cfg.tiers[t], tagline: e.target.value } } })} /></Field>
                  {SERVICES.map((sv) => (
                    <Field key={sv} label={`${sv === 'cctv' ? 'CCTV' : sv === 'electrical' ? 'Electrical' : 'Security'} points`} htmlFor={`es-tf-${t}-${sv}`} hint="One per line">
                      <Textarea id={`es-tf-${t}-${sv}`} rows={3} value={cfg.tiers[t].features[sv].join('\n')} onChange={(e) => set({ tiers: { ...cfg.tiers, [t]: { ...cfg.tiers[t], features: { ...cfg.tiers[t].features, [sv]: e.target.value.split('\n') } } } })} />
                    </Field>
                  ))}
                </div>
              ))}
            </div>
          </Section>

          <Section title="Travel charges" description="Each area belongs to a zone. The zone’s charge is added to the estimate as a travel line." actions={<Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ zones: [...cfg.zones, { id: uid('z'), name: 'New zone', charge: 0 }] })}>Add zone</Button>}>
            <div className="grid gap-3 sm:grid-cols-3">
              {cfg.zones.map((z) => (
                <div key={z.id} className="rounded-xl border border-ink-900/[0.1] p-3">
                  <Input value={z.name} onChange={(e) => set({ zones: cfg.zones.map((x) => (x.id === z.id ? { ...x, name: e.target.value } : x)) })} aria-label="Zone name" />
                  <NumberInput className="mt-2" prefix="₹" value={z.charge} onChange={(v) => set({ zones: cfg.zones.map((x) => (x.id === z.id ? { ...x, charge: v } : x)) })} aria-label="Zone charge" />
                  {cfg.zones.length > 1 && <button type="button" onClick={() => set({ zones: cfg.zones.filter((x) => x.id !== z.id) })} className="mt-1 inline-flex h-10 items-center text-[14px] font-medium text-ink-500 hover:text-red-600 sm:h-8 sm:text-[13px]">Remove zone</button>}
                </div>
              ))}
            </div>
            <div className="mt-6 overflow-x-auto rounded-xl border border-ink-900/[0.1]">
              <table className="w-full text-[15px] sm:text-sm sm:min-w-[520px]">
                <thead className="bg-mist-50"><tr className="text-left text-[13px] text-ink-500"><th className="px-4 py-2.5 font-semibold">Area</th><th className="px-4 py-2.5 font-semibold max-sm:hidden">Taluka</th><th className="px-4 py-2.5 font-semibold">Zone</th><th className="w-10" /></tr></thead>
                <tbody className="divide-y divide-ink-900/[0.07]">
                  {areas.map((a, i) => (
                    <tr key={i}>
                      <td className="py-1.5 pl-2 pr-1 sm:px-4"><input aria-label="Area" value={a.name} onChange={(e) => setAreas(areas.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} className="w-full rounded-lg border border-transparent px-2 py-1 hover:border-ink-900/[0.1] focus:border-flame-500 focus:outline-none max-sm:h-11 max-sm:text-[16px]" /></td>
                      <td className="px-4 py-1.5 max-sm:hidden"><input aria-label="Taluka" value={a.taluka} onChange={(e) => setAreas(areas.map((x, k) => (k === i ? { ...x, taluka: e.target.value } : x)))} className="w-full rounded-lg border border-transparent px-2 py-1 text-ink-600 hover:border-ink-900/[0.1] focus:border-flame-500 focus:outline-none" /></td>
                      <td className="px-1 py-1.5 sm:px-4"><Select aria-label={`Zone for ${a.name}`} className="max-sm:h-11 sm:h-10" value={a.zone} onChange={(e) => setAreas(areas.map((x, k) => (k === i ? { ...x, zone: e.target.value } : x)))} options={cfg.zones.map((z) => ({ value: z.id, label: z.name }))} /></td>
                      <td className="pr-1 sm:pr-3"><button type="button" onClick={() => setAreas(areas.filter((_, k) => k !== i))} className="grid h-10 w-9 place-items-center rounded-lg text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${a.name}`}><X className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button className="mt-3" size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAreas([...areas, { name: 'New area', taluka: '', district: 'North Goa', zone: cfg.zones[0]?.id ?? 'z1' }])}>Add area</Button>
          </Section>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <Section title="Live preview" description="Sample jobs priced with these settings.">
            <div className="space-y-4">
              {sample.map((x) => (
                <div key={x.name} className="rounded-xl border border-ink-900/[0.1] p-3">
                  <p className="font-semibold">{x.name}</p>
                  <p className="text-[13px] text-ink-500">{x.all.better.summary}</p>
                  <dl className="mt-2 space-y-1 text-[15px] sm:text-sm">
                    {(['good', 'better', 'best'] as Tier[]).map((t) => (
                      <div key={t} className="flex justify-between"><dt className="text-ink-500">{cfg.tiers[t].name}</dt><dd className="font-semibold tabular-nums">{formatRange(x.all[t].low, x.all[t].high)}</dd></div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
            {dirty && <p className="mt-3 text-[13px] font-medium text-amber-800">Not saved yet: the website still uses the old settings.</p>}
          </Section>
        </div>
      </div>
    </>
  );
}
