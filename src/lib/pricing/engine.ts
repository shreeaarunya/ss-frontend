// The pricing engine: turns the customer's answers into an itemised estimate,
// using only the price list and the estimator settings. The same module will
// run on the server later, so the online price and the final quote agree.
import type { Area, Coupon, EstimateInput, EstimateLine, EstimateResult, EstimatorConfig, LineCategory, PriceItem, Tier } from '@/types';
import { APPLIANCES, SIZE_LABELS } from './defaults';
import { channelsFor, kitHighlights, kitRows, kitTitle, packsFor } from './kit';
import { round2, roundTo, sum } from '@/lib/utils';

export interface PricingContext {
  items: PriceItem[];
  config: EstimatorConfig;
  areas: Area[];
  coupons: Coupon[];
}

const RESOLUTION: Record<Tier, string> = { good: '2 MP HD', better: '4 MP IP', best: '8 MP 4K IP' };

export function findItem(ctx: PricingContext, key: string, tier: Tier): PriceItem | undefined {
  return (
    ctx.items.find((i) => i.active && i.key === key && i.tier === tier) ??
    ctx.items.find((i) => i.active && i.key === key && i.tier === 'all')
  );
}

class Lines {
  readonly list: EstimateLine[] = [];
  constructor(private ctx: PricingContext, private tier: Tier) {}

  add(key: string, qty: number, category: LineCategory, detail?: string): void {
    if (!(qty > 0)) return;
    const item = findItem(this.ctx, key, this.tier);
    if (!item) return; // item removed from the price list: leave it out rather than guess
    const q = round2(qty);
    this.list.push({
      key,
      name: item.name,
      detail,
      hsn: item.hsn,
      qty: q,
      unit: item.unit,
      rate: item.rate,
      amount: round2(q * item.rate),
      gst: item.gst,
      cost: round2(q * item.cost),
      category,
    });
  }

  custom(line: Omit<EstimateLine, 'amount'>): void {
    this.list.push({ ...line, amount: round2(line.qty * line.rate) });
  }
}

interface Part {
  summary: string;
  highlights: string[];
  notes: string[];
}

export { channelsFor };

export function storageNeededTB(cameras: number, mbps: number, days: number): number {
  return (cameras * mbps * 3600 * 24 * days) / 8 / 1e6;
}

export function pickDisks(needTB: number): { size: number; count: number } {
  const sizes = [2, 4, 6, 8]; // his 1 TB and 2 TB disks cost the same, so start at 2 TB
  if (needTB <= 8) return { size: sizes.find((s) => s >= needTB) ?? 8, count: 1 };
  return { size: 8, count: Math.ceil(needTB / 8) };
}

/** Cable per camera: the customer's own figure, or the estimator's figure for the property size and floors. */
export function cableRunPerCamera(input: EstimateInput, ctx: PricingContext): number {
  const own = input.cctv.cableRun ?? 0;
  if (own > 0) return Math.round(own);
  const p = input.property;
  return ctx.config.cableRun[p.size] + Math.max(0, p.floors - 1) * ctx.config.perFloorRun;
}

function priceCctv(input: EstimateInput, ctx: PricingContext, tier: Tier, L: Lines): Part {
  const c = input.cctv;
  const cams = c.indoor + c.outdoor;
  const ip = tier !== 'good';
  if (cams === 0) return { summary: 'CCTV system', highlights: [], notes: ['Add at least one camera to see a price.'] };

  L.add('cam.dome', c.indoor, 'equipment', 'Indoor');
  L.add('cam.bullet', c.outdoor, 'equipment', 'Outdoor, weatherproof');
  const ch = channelsFor(cams);
  L.add(`rec.${ch}`, 1, 'equipment', `${ch} channels for ${cams} cameras`);

  const need = storageNeededTB(cams, ctx.config.bitrate[tier], c.days);
  const disk = pickDisks(need);
  L.add(`hdd.${disk.size}`, disk.count, 'equipment', `About ${need.toFixed(1)} TB needed for ${c.days} days`);

  const perCam = cableRunPerCamera(input, ctx);
  const cable = Math.ceil(cams * perCam * (1 + ctx.config.cableSlackPercent / 100));
  L.add(ip ? 'cable.cat6' : 'cable.coax', cable, 'cabling', `${cams} runs of about ${perCam} m, plus ${ctx.config.cableSlackPercent}% slack`);
  const run = Math.ceil(cable * 0.85);
  if (c.wiring === 'casing') L.add('casing', run, 'cabling', 'Neat surface finish');
  if (c.wiring === 'concealed') L.add('conduit', run, 'cabling', 'Inside the wall');

  if (ip) for (const p of packsFor(cams, [4, 8, 16, 24])) L.add(`poe.${p.size}`, p.count, 'equipment', 'Power and video on one cable per camera');
  if (!ip) {
    for (const p of packsFor(cams, [4, 8, 16])) L.add(`smps.${p.size}`, p.count, 'accessories');
    L.add('conn.bnc', cams * 2, 'accessories');
    L.add('conn.dc', cams, 'accessories');
  } else {
    L.add('conn.rj45', cams * 2, 'accessories');
  }
  L.add('jbox', c.indoor, 'accessories');
  L.add('jbox.wp', c.outdoor, 'accessories');
  L.add('spike', 1, 'accessories', 'Surge protection for the recorder');
  const power = c.powerPoints ?? 0;
  L.add('cctv.power', power, 'accessories', 'New sockets near the recorder or cameras');

  if (c.audio && tier === 'good') L.add('addon.audio', Math.max(1, c.outdoor), 'equipment');
  if (c.monitor) L.add('monitor', 1, 'equipment');
  if (c.ups) L.add('ups.cctv', 1, 'equipment', 'Keeps recording during power cuts');
  if (c.rack) L.add('rack.2u', 1, 'equipment', 'Keeps the recorder safe from tampering');

  L.add('lab.camera', cams, 'labour');
  L.add('lab.cable', cable, 'labour');
  if (c.wiring === 'concealed') L.add('lab.concealed', run, 'labour');
  if (c.height) L.add('lab.height', cams, 'labour', 'Cameras above about 12 ft');
  L.add('lab.power', power, 'labour');
  L.add('lab.setup', 1, 'labour');

  const diskLabel = disk.count > 1 ? `${disk.count} × ${disk.size} TB` : `${disk.size} TB`;
  return {
    summary: `${cams}-camera CCTV system`,
    highlights: [
      `${cams} cameras: ${c.indoor} indoor, ${c.outdoor} outdoor`,
      `${RESOLUTION[tier]} cameras${c.night === 'colour' || tier === 'best' ? ' with colour night vision' : ' with infrared night vision'}`,
      `${ch}-channel ${ip ? 'NVR' : 'DVR'} with ${diskLabel}: ${c.days} days of recording`,
      `About ${cable} m of ${ip ? 'Cat6' : '3+1'} cable${c.wiring === 'concealed' ? ', concealed' : c.wiring === 'casing' ? ' in PVC casing' : ''}`,
      ...(c.mobile ? ['Live view on your phone, set up by us'] : []),
      'Cable, fittings, installation, setup and testing included',
    ],
    notes: [],
  };
}

/** A system the customer put together in the package builder. */
function priceKit(input: EstimateInput, ctx: PricingContext, L: Lines): Part {
  const kit = input.kit!;
  for (const r of kitRows(kit, ctx.config.kit)) L.add(r.key, r.qty, r.category, r.detail);
  return {
    summary: kitTitle(kit),
    highlights: [...kitHighlights(kit), 'Installation, setup and testing included'],
    notes: ['The cable length is an estimate. The final bill follows the material actually used, measured on site.', 'Internet or SIM router, civil work and painting are not included unless listed.'],
  };
}

function priceElectrical(input: EstimateInput, _ctx: PricingContext, _tier: Tier, L: Lines): Part {
  const e = input.electrical;
  const notes: string[] = [];
  switch (e.job) {
    case 'wiring':
    case 'rewiring':
    case 'points': {
      const pts = e.points;
      const total = sum(Object.values(pts));
      if (total === 0) return { summary: 'Electrical points', highlights: [], notes: ['Add at least one point to see a price.'] };
      L.add('pt.light', pts.light, 'cabling');
      L.add('pt.fan', pts.fan, 'cabling');
      L.add('pt.socket', pts.socket, 'cabling');
      L.add('pt.power', pts.power, 'cabling');
      L.add('pt.ac', pts.ac, 'cabling');
      L.add('pt.geyser', pts.geyser, 'cabling');
      L.add(e.finish === 'concealed' ? 'lab.point.concealed' : 'lab.point.surface', total, 'labour');
      if (e.job === 'rewiring') L.add('lab.rewire', total, 'labour');
      const highlights = [`${total} points`, e.finish === 'concealed' ? 'Concealed wiring inside the walls' : 'Surface wiring in neat casing'];
      if (e.job !== 'points') {
        const circuits = Math.ceil((pts.light + pts.fan) / 8) + Math.ceil((pts.socket + pts.power) / 6) + pts.ac + pts.geyser;
        const ways = [4, 8, 12, 16].find((w) => w >= circuits + 1) ?? 16;
        L.add(`db.${ways}`, 1, 'equipment', `${circuits} circuits`);
        L.add('mcb', circuits, 'equipment');
        L.add('rccb', 1, 'equipment', 'Protects against electric shock');
        L.add('earthing', 1, 'equipment');
        highlights.push(`${ways}-way distribution board, ${circuits} MCBs and an RCCB`, 'New earthing pit, tested before handover');
      }
      return { summary: e.job === 'points' ? `${total} additional points` : `${e.job === 'rewiring' ? 'Rewiring' : 'New wiring'}, ${total} points`, highlights, notes };
    }
    case 'inverter': {
      const watts = sum(APPLIANCES.map((a) => (e.appliances[a.id] ?? 0) * a.watts));
      if (watts === 0) return { summary: 'Inverter backup', highlights: [], notes: ['Add the appliances you want to run during a power cut.'] };
      const va = watts / 0.8;
      const inv = [900, 1100, 1500, 2000, 2500, 3500].find((v) => v >= va) ?? 3500;
      const volts = inv <= 1100 ? 12 : inv <= 2500 ? 24 : 48;
      const batteries = volts / 12;
      const ah = (watts * e.backupHours) / (volts * 0.75);
      const batAh = [100, 150, 200].find((x) => x >= ah) ?? 200;
      if (ah > 200) notes.push('This load needs more than one battery bank for the backup time you chose. We will size it on site.');
      if (va > 3500) notes.push('This load is above a single 3500 VA inverter. We will suggest a split or a larger system.');
      L.add(`inv.${inv}`, 1, 'equipment', `For about ${Math.round(watts)} W of load`);
      L.add(`bat.${batAh}`, batteries, 'equipment', `${e.backupHours} h backup at that load`);
      L.add('trolley', batteries, 'accessories');
      L.add('lab.inverter', 1, 'labour');
      return {
        summary: `${inv} VA inverter backup`,
        highlights: [`${inv} VA inverter for about ${Math.round(watts)} W`, `${batteries} × ${batAh} Ah tubular battery`, `Around ${e.backupHours} hours of backup at that load`],
        notes,
      };
    }
    case 'load':
      L.add('lab.load', 1, 'labour');
      L.add('cable.service', 10, 'cabling', 'Upgrade from meter to board, if needed');
      return {
        summary: 'Load enhancement',
        highlights: ['Application paperwork handled for you', 'Site work and cable upgrade if needed'],
        notes: ['Electricity Department fees are paid separately, as per their schedule.'],
      };
    case 'connection':
      L.add('lab.connection', 1, 'labour');
      L.add('conn.meterboard', 1, 'equipment');
      L.add('cable.service', 15, 'cabling');
      L.add('rccb', 1, 'equipment');
      L.add('earthing', 1, 'equipment');
      return {
        summary: 'New electricity connection',
        highlights: ['Application paperwork handled for you', 'Meter board, main switch, RCCB and earthing'],
        notes: ['Electricity Department fees and deposits are paid separately, as per their schedule.'],
      };
    case 'testing': {
      const s = input.property.size;
      L.add(`lab.testing.${s === 's' ? 's' : s === 'm' ? 'm' : 'l'}`, 1, 'labour');
      return {
        summary: 'Electrical safety test and report',
        highlights: ['Earth resistance, insulation and RCCB trip tests', 'Polarity and load checks on every circuit', 'Written report with observations'],
        notes: [],
      };
    }
  }
}

function priceSecurity(input: EstimateInput, _ctx: PricingContext, _tier: Tier, L: Lines): Part {
  const s = input.security;
  const highlights: string[] = [];
  const has = (k: (typeof s.systems)[number]) => s.systems.includes(k);
  if (s.systems.length === 0) return { summary: 'Security system', highlights: [], notes: ['Pick at least one system to see a price.'] };

  if (has('alarm')) {
    L.add('alarm.panel', 1, 'equipment');
    L.add('alarm.door', s.alarm.doors, 'equipment');
    L.add('alarm.pir', s.alarm.motion, 'equipment');
    L.add('alarm.siren', s.alarm.sirens, 'equipment');
    L.add('alarm.remote', s.alarm.remotes, 'accessories');
    L.add('lab.alarm', 1, 'labour');
    highlights.push(`Burglar alarm: ${s.alarm.doors} door/window sensors, ${s.alarm.motion} motion sensors`);
  }
  if (has('vdp')) {
    L.add('vdp.door', s.vdp.doors, 'equipment');
    L.add('vdp.monitor', s.vdp.monitors, 'equipment');
    L.add('cable.vdp', s.vdp.doors * 20, 'cabling');
    L.add('lab.device', s.vdp.doors + s.vdp.monitors, 'labour');
    highlights.push(`Video door phone: ${s.vdp.doors} door unit${s.vdp.doors > 1 ? 's' : ''}, ${s.vdp.monitors} monitor${s.vdp.monitors > 1 ? 's' : ''}`);
  }
  if (has('access')) {
    const reader = s.access.mode === 'card' ? 'acc.card' : s.access.mode === 'finger' ? 'acc.finger' : 'acc.face';
    L.add(reader, s.access.doors, 'equipment');
    L.add('acc.lock', s.access.doors, 'equipment');
    L.add('acc.exit', s.access.doors, 'accessories');
    L.add('cable.cat6', s.access.doors * 25, 'cabling');
    L.add('lab.access', s.access.doors, 'labour');
    if (s.access.attendance) L.add('lab.software', 1, 'labour');
    highlights.push(`Access control on ${s.access.doors} door${s.access.doors > 1 ? 's' : ''} by ${s.access.mode === 'card' ? 'card' : s.access.mode === 'finger' ? 'fingerprint' : 'face'}${s.access.attendance ? ', with attendance reports' : ''}`);
  }
  if (has('boom')) {
    L.add('boom.unit', s.boom.lanes, 'equipment');
    L.add('boom.loop', s.boom.lanes, 'accessories');
    if (s.boom.rfid) {
      L.add('boom.rfid', s.boom.lanes, 'equipment');
      L.add('boom.tag', s.boom.tags, 'accessories');
    }
    L.add('lab.boom', s.boom.lanes, 'labour');
    highlights.push(`Boom barrier on ${s.boom.lanes} lane${s.boom.lanes > 1 ? 's' : ''}${s.boom.rfid ? ` with RFID for ${s.boom.tags} vehicles` : ''}`);
  }
  if (has('flap')) {
    L.add('flap.unit', s.flap.lanes, 'equipment');
    L.add('flap.reader', s.flap.lanes, 'equipment');
    L.add('lab.flap', s.flap.lanes, 'labour');
    highlights.push(`Flap barrier: ${s.flap.lanes} lane${s.flap.lanes > 1 ? 's' : ''}`);
  }
  if (has('epabx')) {
    const size = s.epabx.extensions <= 8 && s.epabx.lines <= 2 ? 'small' : s.epabx.extensions <= 16 && s.epabx.lines <= 4 ? 'medium' : 'large';
    L.add(`epabx.${size}`, 1, 'equipment');
    L.add('epabx.phone', s.epabx.extensions, 'equipment');
    L.add('cable.phone', s.epabx.extensions * 15, 'cabling');
    L.add('lab.epabx', 1, 'labour');
    highlights.push(`EPABX with ${s.epabx.lines} lines and ${s.epabx.extensions} extensions`);
  }
  const names = s.systems.length === 1 ? highlights[0]?.split(':')[0] ?? 'Security system' : `${s.systems.length} security systems`;
  return { summary: names, highlights, notes: [] };
}

export function couponDiscount(code: string | undefined, subtotal: number, coupons: Coupon[]): { amount: number; label?: string } {
  if (!code) return { amount: 0 };
  const c = coupons.find((x) => x.active && x.code.toUpperCase() === code.trim().toUpperCase());
  if (!c) return { amount: 0 };
  const raw = c.type === 'percent' ? (subtotal * c.value) / 100 : c.value;
  return { amount: Math.min(raw, c.maxDiscount || raw, subtotal), label: `${c.code}: ${c.label}` };
}

export function estimate(input: EstimateInput, ctx: PricingContext, tier: Tier = input.tier): EstimateResult {
  const L = new Lines(ctx, tier);
  const part =
    input.service === 'cctv' && input.kit ? priceKit(input, ctx, L) :
    input.service === 'cctv' ? priceCctv(input, ctx, tier, L) : input.service === 'electrical' ? priceElectrical(input, ctx, tier, L) : priceSecurity(input, ctx, tier, L);

  if (L.list.length > 0) {
    const area = ctx.areas.find((a) => a.name === input.property.area);
    const zone = ctx.config.zones.find((z) => z.id === area?.zone);
    if (zone && zone.charge > 0) {
      L.custom({ key: 'travel', name: `Travel and transport (${zone.name})`, hsn: '9965', qty: 1, unit: 'job', rate: zone.charge, gst: 18, cost: 0, category: 'travel' });
    }
  }

  const subtotal = round2(sum(L.list.map((l) => l.amount)));
  const disc = couponDiscount(input.coupon, subtotal, ctx.coupons);
  const ratio = subtotal > 0 ? (subtotal - disc.amount) / subtotal : 1;
  // With GST-inclusive rates the tax is the part inside each amount; otherwise it goes on top.
  const included = !!ctx.config.pricesIncludeGst;
  const gst = round2(sum(L.list.map((l) => (included ? (l.amount * l.gst) / (100 + l.gst) : (l.amount * l.gst) / 100))) * ratio);
  const net = round2(subtotal - disc.amount);
  const taxable = included ? round2(net - gst) : net;
  const total = Math.round(taxable + gst);
  const r = ctx.config.rangePercent / 100;
  const sizeLabel = SIZE_LABELS[input.property.type][input.property.size];

  return {
    service: input.service,
    tier,
    lines: L.list,
    subtotal,
    discount: round2(disc.amount),
    discountLabel: disc.label,
    taxable,
    gst,
    total,
    low: total > 0 ? roundTo(total * (1 - r), 100) : 0,
    high: total > 0 ? roundTo(total * (1 + r), 100) : 0,
    summary: part.summary,
    highlights: part.highlights,
    ...(included ? { gstIncluded: true } : {}),
    ...(input.service === 'cctv' && input.kit ? { custom: true } : {}),
    notes: [...part.notes, ...(total > 0 && !input.kit ? [`Sized for ${sizeLabel}${input.property.area ? ` in ${input.property.area}` : ''}. The final price is confirmed after a site visit.`] : [])],
  };
}

export function estimateAllTiers(input: EstimateInput, ctx: PricingContext): Record<Tier, EstimateResult> {
  return {
    good: estimate(input, ctx, 'good'),
    better: estimate(input, ctx, 'better'),
    best: estimate(input, ctx, 'best'),
  };
}
