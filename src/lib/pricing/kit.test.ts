// The CCTV package builder, checked against the owner's own examples and quotations.
import { describe, expect, it } from 'vitest';
import type { CctvKitInput, EstimateInput } from '@/types';
import { SAMPLE_AREAS, SAMPLE_COUPONS, SAMPLE_ESTIMATOR, SAMPLE_PRICE_ITEMS } from '@/data/catalog';
import { defaultInput } from './defaults';
import { estimate, findItem } from './engine';
import { cableMetres, changeKit, defaultKit, kitRows, normaliseKit, packsFor, pricedKitGroups, recordingDays, suggestedDisk, switchSystem } from './kit';

const ctx = { items: SAMPLE_PRICE_ITEMS, config: SAMPLE_ESTIMATOR, areas: SAMPLE_AREAS, coupons: SAMPLE_COUPONS };
const kit = (patch: Partial<CctvKitInput>): CctvKitInput => ({ ...defaultKit(patch.system ?? 'analog'), ...patch });
const input = (k: CctvKitInput): EstimateInput => ({ ...defaultInput('cctv'), property: { type: 'house', size: 'm', floors: 1, area: 'Taleigao' }, kit: k });
const qty = (k: CctvKitInput) => Object.fromEntries(kitRows(k).map((r) => [r.key, r.qty]));

describe('CCTV package builder', () => {
  it('works out the owner’s analog example: 5 cameras', () => {
    const q = qty(kit({ system: 'analog', cameras: 5, channels: 8, look: 'both', bullets: 3 }));
    expect(q).toMatchObject({ 'dvr.8': 1, 'smps.8': 1, jbox: 5, 'conn.bnc': 10, 'conn.dc': 5, spike: 1, 'cable.coax': 100, 'lab.camera': 5 });
    expect(q['cam.analog.2.bullet']).toBe(3);
    expect(q['cam.analog.2.dome']).toBe(2);
  });

  it('works out the owner’s IP example: 5 cameras', () => {
    const q = qty(kit({ system: 'ip', cameras: 5, channels: 8, resolution: 8, look: 'dome' }));
    expect(q).toMatchObject({ 'nvr.8': 1, 'poe.8': 1, jbox: 5, 'conn.rj45': 5, spike: 1, 'cable.cat6': 100, 'rack.2u': 1, 'cam.ip.8.dome': 5 });
    expect(q['conn.bnc']).toBeUndefined();
  });

  it('comes within 2% of his handwritten 4-camera quotation (₹33,415)', () => {
    const k = kit({ system: 'analog', cameras: 4, channels: 4, resolution: 2, look: 'both', bullets: 2, cableRun: 22, hdd: 2, extras: { 'rack.2u': 1 } });
    const total = estimate(input(k), ctx).total;
    expect(Math.abs(total - 33415) / 33415).toBeLessThan(0.02);
  });

  it('recommends a recorder that fits and keeps the choice valid', () => {
    expect(normaliseKit(kit({ cameras: 9, channels: 4 })).channels).toBe(16);
    expect(normaliseKit(kit({ cameras: 3, channels: 16 })).channels).toBe(16);
    expect(normaliseKit(kit({ system: 'analog', resolution: 8 })).resolution).toBe(6);
    expect(normaliseKit(kit({ cameras: 1, look: 'both', bullets: 3 })).bullets).toBe(1);
  });

  it('moves everything still on the recommendation when the cameras change', () => {
    const five = changeKit(defaultKit('analog'), { cameras: 5 });
    expect(five).toMatchObject({ channels: 8, bullets: 3 });
    expect(changeKit(five, { cameras: 4 })).toMatchObject({ channels: 4, bullets: 2 });
    // through one camera and back, "both" is remembered
    expect(changeKit(changeKit(five, { cameras: 1 }), { cameras: 6 })).toMatchObject({ look: 'both', bullets: 3 });
    // canopies follow the outdoor cameras until the customer sets their own number
    const canopies = changeKit(five, { extras: { canopy: 3 } });
    expect(changeKit(canopies, { cameras: 8 }).extras.canopy).toBe(4);
    expect(changeKit(changeKit(five, { extras: { canopy: 1 } }), { cameras: 8 }).extras.canopy).toBe(1);
  });

  it('leaves the customer’s own choices alone when the cameras change', () => {
    const own = changeKit(changeKit(changeKit(defaultKit('analog'), { cameras: 8 }), { bullets: 6 }), { channels: 32, hdd: 8 });
    expect(changeKit(own, { cameras: 10 })).toMatchObject({ channels: 32, hdd: 8, bullets: 8 });
  });

  it('switches system with the accessories that system needs', () => {
    const analog = changeKit(defaultKit('analog'), { cameras: 5, adjust: { 'conn.bnc': 4 }, extras: { canopy: 2 } });
    const ip = switchSystem(analog, 'ip');
    expect(ip).toMatchObject({ system: 'ip', cameras: 5, channels: 8, resolution: 4, adjust: {}, extras: { canopy: 2, 'rack.2u': 1 } });
    expect(switchSystem(ip, 'analog')).toMatchObject({ system: 'analog', resolution: 2, extras: { canopy: 2 } });
    expect(switchSystem(ip, 'analog').extras['rack.2u']).toBeUndefined();
  });

  it('shows every rupee of the package, with installation and travel on their own', () => {
    const k = kit({ system: 'ip', cameras: 5, channels: 8 });
    const i = { ...input(k), property: { ...input(k).property, area: 'Canacona' } };
    const e = estimate(i, ctx);
    const groups = pricedKitGroups(kitRows(k), e.lines, (key) => findItem(ctx, key, i.tier));
    expect(groups.reduce((a, g) => a + g.amount, 0)).toBeCloseTo(e.subtotal, 2);
    const install = groups.find((g) => g.id === 'installation')!;
    expect(install.rows.map((r) => r.key)).toEqual(['lab.camera', 'lab.cable', 'lab.setup', 'travel']);
    expect(install.amount).toBe(5 * 850 + 100 * 20 + 650 + 600);
  });

  it('splits power supplies and PoE switches over the sizes sold', () => {
    expect(packsFor(5, [4, 8, 16])).toEqual([{ size: 8, count: 1 }]);
    expect(packsFor(32, [4, 8, 16])).toEqual([{ size: 16, count: 2 }]);
    expect(packsFor(28, [4, 8, 16, 24])).toEqual([{ size: 24, count: 1 }, { size: 4, count: 1 }]);
  });

  it('keeps the customer’s changes when the camera count changes', () => {
    const k = kit({ cameras: 5, adjust: { jbox: 2 }, extras: { canopy: 3 } });
    expect(qty(k).jbox).toBe(7);
    expect(qty({ ...k, cameras: 8 }).jbox).toBe(10);
    expect(qty({ ...k, adjust: { jbox: -99 } }).jbox).toBe(0);
    expect(qty(k).canopy).toBe(3);
  });

  it('prices GST as part of the rates and leaves removed items out', () => {
    const e = estimate(input(kit({ cameras: 4, adjust: { spike: -1 } })), ctx);
    expect(e.gstIncluded).toBe(true);
    expect(e.custom).toBe(true);
    expect(e.total).toBe(Math.round(e.subtotal));
    expect(e.gst).toBeCloseTo((e.subtotal * 18) / 118, 0);
    expect(e.lines.some((l) => l.key === 'spike')).toBe(false);
  });

  it('suggests a disk that keeps about two weeks', () => {
    expect(suggestedDisk(4, 2)).toBe(2);
    expect(recordingDays({ cameras: 4, resolution: 2, hdd: 2 })).toBeGreaterThanOrEqual(14);
    expect(cableMetres({ cameras: 3, cableRun: 22 })).toBe(70);
  });

  it('uses two disks only where the recorder has room for them', () => {
    expect(suggestedDisk(32, 4)).toBe(16);
    expect(qty(kit({ system: 'ip', cameras: 32, resolution: 4, hdd: 16 }))['hdd.8']).toBe(2);
    expect(suggestedDisk(8, 8)).toBe(8);
    expect(normaliseKit(kit({ system: 'ip', cameras: 8, channels: 8, hdd: 16 })).hdd).toBe(8);
  });

  it('has a price for every part it can ask for', () => {
    const keys = new Set(SAMPLE_PRICE_ITEMS.map((i) => i.key));
    const missing = new Set<string>();
    for (const system of ['analog', 'ip'] as const)
      for (const resolution of [2, 4, 5, 6, 8])
        for (const cameras of [1, 5, 9, 17, 32])
          for (const r of kitRows({ ...defaultKit(system), resolution, cameras, look: 'both', bullets: 1, hdd: suggestedDisk(cameras, resolution), extras: { 'rack.2u': 1, 'rack.4u': 1, 'monitor.32': 1, 'ups.cctv': 1, conduit: 1, 'mount.stand': 1, canopy: 1 } }))
            if (!keys.has(r.key)) missing.add(r.key);
    expect([...missing]).toEqual([]);
  });
});
