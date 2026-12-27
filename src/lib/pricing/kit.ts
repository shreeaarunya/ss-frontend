// The CCTV package builder: the customer picks the system, the cameras and the recorder, and every
// accessory follows from that. The builder page shows these rows and lets people change them; the
// pricing engine turns the same rows into the estimate, so the page, the quotation and the server
// always agree. Rules follow Sankesh's own quotations.
import type { CctvKitInput, CctvSystem, EstimateLine, LineCategory } from '@/types';

export const CHANNELS = [4, 8, 16, 32];
export const RESOLUTIONS: Record<CctvSystem, number[]> = { analog: [2, 4, 5, 6], ip: [2, 4, 5, 6, 8] };
/** Hard disk sizes in TB. 16 is two 8 TB disks, which recorders with 16 or more channels have room for. */
export const DISKS = [2, 4, 6, 8, 16];
export const disksFor = (channels: number) => DISKS.filter((tb) => tb <= 8 || channels >= 16);
export const MAX_CAMERAS = 32;
/** Sizes that CCTV power supplies and PoE switches are sold in. */
const PSU_SIZES = [4, 8, 16];
const POE_SIZES = [4, 8, 16, 24];
export const CABLE_RUN = { min: 5, max: 100, start: 20 };

/** Smallest recorder that fits the cameras. */
export function channelsFor(cameras: number): number {
  return CHANNELS.find((c) => c >= cameras) ?? 32;
}

/** Recording bitrate per camera in Mbps (H.265), used to work out how many days a disk holds. */
const MBPS: Record<number, number> = { 2: 1.5, 4: 2.5, 5: 3, 6: 3.5, 8: 5 };

export function recordingDays(k: Pick<CctvKitInput, 'cameras' | 'resolution' | 'hdd'>): number {
  if (!k.hdd || !k.cameras) return 0;
  const gbPerDay = k.cameras * (MBPS[k.resolution] ?? 2.5) * 10.8;
  return Math.floor((k.hdd * 930) / gbPerDay);
}

/** The smallest disk that keeps at least two weeks; the most the recorder takes for big systems. */
export function suggestedDisk(cameras: number, resolution: number): number {
  const sizes = disksFor(channelsFor(cameras));
  return sizes.find((hdd) => recordingDays({ cameras, resolution, hdd }) >= 14) ?? sizes[sizes.length - 1];
}

/** Splits a camera count over the sizes that power supplies and PoE switches come in, biggest first. */
export function packsFor(n: number, sizes: number[]): { size: number; count: number }[] {
  const big = sizes[sizes.length - 1];
  const out: { size: number; count: number }[] = [];
  let left = Math.max(0, Math.round(n));
  if (left > big) {
    out.push({ size: big, count: Math.floor(left / big) });
    left %= big;
  }
  if (left > 0) {
    const size = sizes.find((s) => s >= left) ?? big;
    const same = out.find((p) => p.size === size);
    if (same) same.count += 1;
    else out.push({ size, count: 1 });
  }
  return out;
}

export interface KitExtra {
  key: string;
  label: string;
  hint: string;
  category: LineCategory;
  systems: CctvSystem[];
  /** The quantity to start with when it is switched on. */
  start: (k: CctvKitInput) => number;
}

const outdoor = (k: CctvKitInput) => Math.max(1, bulletCount(k));

/** What people often add. Prices come from the price list, by key. */
export const KIT_EXTRAS: KitExtra[] = [
  { key: 'rack.2u', label: '2U wall rack', hint: 'Keeps the recorder locked, cool and out of reach.', category: 'accessories', systems: ['analog', 'ip'], start: () => 1 },
  { key: 'rack.4u', label: '4U wall rack', hint: 'Room for the recorder, PoE switch and UPS together.', category: 'accessories', systems: ['analog', 'ip'], start: () => 1 },
  { key: 'patch.cord', label: 'Network patch cords', hint: 'Ready-made leads between the recorder, PoE switch and router.', category: 'accessories', systems: ['ip'], start: (k) => 1 + packsFor(k.cameras, POE_SIZES).reduce((a, p) => a + p.count, 0) },
  { key: 'monitor.32', label: '32-inch monitor', hint: 'Watch every camera without a phone.', category: 'equipment', systems: ['analog', 'ip'], start: () => 1 },
  { key: 'ups.cctv', label: 'UPS backup', hint: 'Keeps recording when the power goes.', category: 'equipment', systems: ['analog', 'ip'], start: () => 1 },
  { key: 'conduit', label: 'Conduit pipe for the cable', hint: 'Cable hidden inside PVC pipe, with bends and clips.', category: 'cabling', systems: ['analog', 'ip'], start: (k) => Math.ceil(cableMetres(k) / 2) },
  { key: 'mount.stand', label: 'Mounting stands', hint: 'Raised brackets for corners, pillars and poles.', category: 'accessories', systems: ['analog', 'ip'], start: outdoor },
  { key: 'canopy', label: 'Rain canopies', hint: 'A small roof over each outdoor camera.', category: 'accessories', systems: ['analog', 'ip'], start: outdoor },
];

export function defaultKit(system: CctvSystem): CctvKitInput {
  const cameras = 4;
  const resolution = system === 'ip' ? 4 : 2;
  return {
    system, cameras, channels: channelsFor(cameras), resolution, look: 'both', bullets: 2,
    cableRun: CABLE_RUN.start, hdd: suggestedDisk(cameras, resolution), adjust: {}, extras: system === 'ip' ? { 'rack.2u': 1 } : {},
  };
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min));

/** Makes any selection valid: a recorder that fits, a resolution the system has, a sensible bullet and dome mix. */
export function normaliseKit(k: CctvKitInput): CctvKitInput {
  const system: CctvSystem = k.system === 'ip' ? 'ip' : 'analog';
  const cameras = clamp(k.cameras, 1, MAX_CAMERAS);
  const channels = CHANNELS.includes(k.channels) && k.channels >= cameras ? k.channels : channelsFor(cameras);
  const options = RESOLUTIONS[system];
  const resolution = options.includes(k.resolution) ? k.resolution : options.reduce((a, b) => (Math.abs(b - k.resolution) < Math.abs(a - k.resolution) ? b : a));
  const look = k.look === 'dome' || k.look === 'both' ? k.look : 'bullet';
  const clean = (o: Record<string, number> | undefined, min: number) =>
    Object.fromEntries(Object.entries(o ?? {}).filter(([key, v]) => key.length <= 40 && Number.isFinite(v)).map(([key, v]) => [key, clamp(v, min, 500)]));
  return {
    system, cameras, channels, resolution, look,
    bullets: look === 'bullet' || (look === 'both' && cameras === 1) ? cameras : look === 'dome' ? 0 : clamp(k.bullets, 1, cameras - 1),
    cableRun: clamp(k.cableRun, CABLE_RUN.min, CABLE_RUN.max),
    hdd: !DISKS.includes(k.hdd) ? 0 : disksFor(channels).includes(k.hdd) ? k.hdd : 8,
    adjust: clean(k.adjust, -500),
    extras: clean(k.extras, 0),
  };
}

export function bulletCount(k: CctvKitInput): number {
  return normaliseKit(k).bullets;
}

/**
 * Applies a change to the package. Whatever was still on the recommendation (recorder size, hard
 * disk, an even split of bullets and domes, extras counted per camera) moves to the new
 * recommendation; whatever the customer set differently stays as they set it.
 */
export function changeKit(prev: CctvKitInput, patch: Partial<CctvKitInput>): CctvKitInput {
  const a = normaliseKit(prev);
  const next = { ...a, ...patch };
  const cameras = clamp(next.cameras, 1, MAX_CAMERAS);
  if (patch.channels === undefined && a.channels === channelsFor(a.cameras)) next.channels = channelsFor(cameras);
  if (patch.hdd === undefined && a.hdd === suggestedDisk(a.cameras, a.resolution)) next.hdd = suggestedDisk(cameras, next.resolution);
  if (patch.bullets === undefined && next.look === 'both') {
    const domes = a.cameras - a.bullets;
    const even = a.look !== 'both' || Math.abs(a.bullets - domes) <= 1;
    next.bullets = even ? Math.ceil(cameras / 2) : cameras - domes;
  }
  const b = normaliseKit(next);
  if (patch.extras !== undefined) return b;
  const extras = { ...b.extras };
  for (const x of KIT_EXTRAS) if (a.extras[x.key] && a.extras[x.key] === x.start(a)) extras[x.key] = x.start(b);
  return { ...b, extras };
}

/** The same cameras on the other system, with that system's own accessories. */
export function switchSystem(prev: CctvKitInput, system: CctvSystem): CctvKitInput {
  const a = normaliseKit(prev);
  if (a.system === system) return a;
  const from = defaultKit(a.system);
  const to = defaultKit(system);
  const kept = Object.fromEntries(Object.entries(a.extras).filter(([key]) => !(key in from.extras) && KIT_EXTRAS.some((x) => x.key === key && x.systems.includes(system))));
  const resolution = a.resolution === from.resolution ? to.resolution : a.resolution;
  const b = normaliseKit({ ...a, system, resolution, adjust: {}, extras: { ...to.extras, ...kept } });
  return a.hdd === suggestedDisk(a.cameras, a.resolution) ? { ...b, hdd: suggestedDisk(b.cameras, b.resolution) } : b;
}

/** Cable for all cameras, rounded up to the next 5 m. */
export function cableMetres(k: Pick<CctvKitInput, 'cameras' | 'cableRun'>): number {
  return Math.ceil((clamp(k.cameras, 1, MAX_CAMERAS) * clamp(k.cableRun, CABLE_RUN.min, CABLE_RUN.max)) / 5) * 5;
}

export type KitGroup = 'main' | 'accessory' | 'extra' | 'installation';

export interface KitRow {
  /** The price-list key. */
  key: string;
  qty: number;
  /** What the cameras need, before the customer's own changes. */
  auto: number;
  category: LineCategory;
  group: KitGroup;
  detail?: string;
  /** The customer can change the quantity. */
  adjustable: boolean;
}

export interface KitRules {
  bncPerCamera: number;
  dcPerCamera: number;
  rj45PerCamera: number;
  boxesPerCamera: number;
  spikeGuards: number;
}

export const DEFAULT_KIT_RULES: KitRules = { bncPerCamera: 2, dcPerCamera: 1, rj45PerCamera: 1, boxesPerCamera: 1, spikeGuards: 1 };

/** Everything in the package, in the order it is shown. Rows with a quantity of 0 are kept, so the page can add them back. */
export function kitRows(input: CctvKitInput, rules: KitRules = DEFAULT_KIT_RULES): KitRow[] {
  const k = normaliseKit(input);
  const ip = k.system === 'ip';
  const n = k.cameras;
  const metres = cableMetres(k);
  const rows: KitRow[] = [];
  const main = (key: string, qty: number, category: LineCategory, detail?: string) => {
    if (qty > 0) rows.push({ key, qty, auto: qty, category, group: 'main', detail, adjustable: false });
  };
  const accessory = (key: string, auto: number, category: LineCategory, detail?: string) => {
    if (auto > 0) rows.push({ key, qty: Math.max(0, auto + (k.adjust[key] ?? 0)), auto, category, group: 'accessory', detail, adjustable: true });
  };

  const spare = k.channels - n;
  main(`${ip ? 'nvr' : 'dvr'}.${k.channels}`, 1, 'equipment', spare > 0 ? `${n} cameras now, room for ${spare} more` : `Full with ${n} cameras`);
  main(`cam.${k.system}.${k.resolution}.bullet`, k.bullets, 'equipment', 'Bullet: outdoors and long views');
  main(`cam.${k.system}.${k.resolution}.dome`, n - k.bullets, 'equipment', 'Dome: indoors and entrances');
  main(`hdd.${Math.min(k.hdd, 8)}`, k.hdd > 8 ? k.hdd / 8 : k.hdd ? 1 : 0, 'equipment', `Keeps about ${recordingDays(k)} days, then records over the oldest`);

  if (ip) {
    for (const p of packsFor(n, POE_SIZES)) accessory(`poe.${p.size}`, p.count, 'equipment', 'Power and video on one cable per camera');
  } else {
    for (const p of packsFor(n, PSU_SIZES)) accessory(`smps.${p.size}`, p.count, 'accessories', `Powers up to ${p.size * p.count} cameras`);
  }
  main(ip ? 'cable.cat6' : 'cable.coax', metres, 'cabling', `${n} ${n === 1 ? 'run' : 'runs'} of about ${k.cableRun} m; measured on site`);
  accessory('jbox', n * rules.boxesPerCamera, 'accessories', 'One behind each camera');
  if (ip) {
    accessory('conn.rj45', n * rules.rj45PerCamera, 'accessories', 'The minimum; more are added if the runs need them');
  } else {
    accessory('conn.bnc', n * rules.bncPerCamera, 'accessories', `${rules.bncPerCamera} per camera, one at each end`);
    accessory('conn.dc', n * rules.dcPerCamera, 'accessories', 'One per camera');
  }
  accessory('spike', rules.spikeGuards, 'accessories', 'Surge protection for the recorder');

  for (const x of KIT_EXTRAS) {
    const qty = k.extras[x.key] ?? 0;
    if (qty > 0 && x.systems.includes(k.system)) rows.push({ key: x.key, qty, auto: 0, category: x.category, group: 'extra', detail: x.hint.replace(/\.$/, ''), adjustable: true });
  }

  const labour = (key: string, qty: number, detail?: string) => rows.push({ key, qty, auto: qty, category: 'labour', group: 'installation', detail, adjustable: false });
  labour('lab.camera', n, 'Fixing, aiming and focusing');
  labour('lab.cable', metres, 'Running and fixing the cable');
  labour('lab.setup', 1, 'Tested with you before we leave');
  return rows;
}

export const KIT_GROUPS: { id: KitGroup; label: string; hint: string }[] = [
  { id: 'main', label: 'Cameras, recorder and cable', hint: 'What you chose above' },
  { id: 'accessory', label: 'Accessories', hint: 'Worked out from your cameras. Change any quantity.' },
  { id: 'extra', label: 'Extras', hint: 'Optional. Remove anything you do not need.' },
  { id: 'installation', label: 'Installation', hint: 'Charged separately from the equipment' },
];

export interface PricedKitRow extends KitRow {
  name: string;
  unit: string;
  /** Undefined when the item is not in the price list; it is then quoted by hand and not in the total. */
  rate?: number;
  amount: number;
}

/** The package as it is shown: every row with its price, in groups, with travel under installation. */
export function pricedKitGroups(rows: KitRow[], lines: EstimateLine[], find: (key: string) => { name: string; unit: string; rate: number } | undefined): { id: KitGroup; label: string; hint: string; rows: PricedKitRow[]; amount: number }[] {
  const travel = lines.filter((l) => l.category === 'travel').map((l): PricedKitRow => ({ key: l.key, name: l.name, unit: l.unit, rate: l.rate, amount: l.amount, qty: l.qty, auto: l.qty, category: 'travel', group: 'installation', adjustable: false }));
  const priced = rows.map((r): PricedKitRow => {
    const item = find(r.key);
    return { ...r, name: item?.name ?? KIT_EXTRAS.find((x) => x.key === r.key)?.label ?? r.key, unit: item?.unit ?? 'pc', rate: item?.rate, amount: lines.find((l) => l.key === r.key)?.amount ?? 0 };
  });
  return KIT_GROUPS.map((g) => {
    const list = [...priced, ...travel].filter((r) => r.group === g.id);
    return { ...g, rows: list, amount: list.reduce((a, r) => a + r.amount, 0) };
  });
}

export const systemName = (s: CctvSystem) => (s === 'ip' ? 'IP' : 'Analog HD');

const diskName = (tb: number) => (tb > 8 ? `${tb / 8} × 8 TB` : `${tb} TB`);

const mixText = (k: CctvKitInput) => {
  const domes = k.cameras - k.bullets;
  return k.bullets && domes ? `${k.bullets} bullet and ${domes} dome` : k.bullets ? `${k.bullets} bullet` : `${domes} dome`;
};

/** The customer's choices, for the enquiry page in the admin panel. */
export function kitFacts(input: CctvKitInput): [string, string][] {
  const k = normaliseKit(input);
  const extras = KIT_EXTRAS.filter((x) => k.extras[x.key] > 0).map((x) => `${x.label}${k.extras[x.key] > 1 ? ` × ${k.extras[x.key]}` : ''}`);
  return [
    ['System', systemName(k.system)],
    ['Cameras', `${k.cameras} (${mixText(k)})`],
    ['Resolution', `${k.resolution} MP`],
    ['Recorder', `${k.channels}-channel ${k.system === 'ip' ? 'NVR' : 'DVR'}`],
    ['Storage', k.hdd ? `${diskName(k.hdd)}, about ${recordingDays(k)} days` : 'No hard disk'],
    ['Cable', `About ${cableMetres(k)} m, ${k.cableRun} m per camera`],
    ['Extras', extras.join(', ') || 'None'],
  ];
}

/** e.g. "5-camera IP system, 4 MP" */
export function kitTitle(input: CctvKitInput): string {
  const k = normaliseKit(input);
  return `${k.cameras}-camera ${systemName(k.system)} CCTV system, ${k.resolution} MP`;
}

export function kitHighlights(input: CctvKitInput): string[] {
  const k = normaliseKit(input);
  return [
    `${mixText(k)} ${k.resolution} MP ${systemName(k.system)} cameras`,
    `${k.channels}-channel ${k.system === 'ip' ? 'NVR' : 'DVR'}${k.channels > k.cameras ? `, room for ${k.channels - k.cameras} more` : ''}`,
    k.hdd ? `${diskName(k.hdd)} hard disk${k.hdd > 8 ? 's' : ''}: about ${recordingDays(k)} days of recording` : 'No hard disk: live view only, or use your own',
    `About ${cableMetres(k)} m of ${k.system === 'ip' ? 'Cat6' : '3+1 CCTV'} cable`,
  ];
}
