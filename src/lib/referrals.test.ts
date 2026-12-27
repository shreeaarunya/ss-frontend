// Checks on the referral programme: rewards, who may use a code, the welcome offer and credit.
import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_AREAS, SAMPLE_COUPONS, SAMPLE_ESTIMATOR, SAMPLE_PRICE_ITEMS } from '@/data/catalog';
import { DEFAULT_SETTINGS } from '@/data/content';
import { defaultInput } from '@/lib/pricing/defaults';
import { estimate, type PricingContext } from '@/lib/pricing/engine';
import { checkReferral, isExpired, REFERRAL_COUPON, rewardFor, statsFor, withWelcomeOffer } from '@/lib/referrals';
import { useDB } from '@/store/db';
import type { Lead, Referral, ReferralProgram } from '@/types';

const ctx: PricingContext = { items: SAMPLE_PRICE_ITEMS, config: SAMPLE_ESTIMATOR, areas: SAMPLE_AREAS, coupons: SAMPLE_COUPONS };
const program: ReferralProgram = structuredClone(DEFAULT_SETTINGS.referral);
const lead = (over: Partial<Lead>): Lead => ({ id: 'l1', ref: 'SS-1', token: 't', createdAt: '', updatedAt: '', kind: 'estimate', service: 'cctv', name: 'Pooja Desai', phone: '9876543225', area: 'Taleigao', source: 'website', referralCode: 'POOJA10', status: 'won', urgent: false, notes: [], activity: [], ...over });
const referral = (over: Partial<Referral>): Referral => ({ id: 'r1', createdAt: '', updatedAt: '', code: 'POOJA10', referrer: { name: 'Pooja', phone: '9876543225' }, friend: { leadId: 'f1', name: 'Joel', phone: '9000000001', area: 'Calangute' }, friendDiscount: 500, status: 'earned', reward: 500, earnedAt: new Date().toISOString(), ...over });

describe('referral rules', () => {
  it('works out the reward: flat, percent with a cap, and below the minimum', () => {
    expect(rewardFor(program, 20000)).toBe(500);
    expect(rewardFor({ ...program, reward: { type: 'percent', value: 5, max: 800 } }, 10000)).toBe(500);
    expect(rewardFor({ ...program, reward: { type: 'percent', value: 5, max: 800 } }, 40000)).toBe(800);
    expect(rewardFor(program, program.minJobValue - 1)).toBe(0);
  });

  it('decides who may use a code', () => {
    const leads = [lead({}), lead({ id: 'l2', name: 'Old Customer', phone: '9111111111', referralCode: 'OLD20' })];
    expect(checkReferral({ leads, referrals: [], program, code: 'pooja10', phone: '9222222222' }).ok).toBe(true);
    expect(checkReferral({ leads, referrals: [], program, code: 'NOPE', phone: '9222222222' })).toMatchObject({ ok: false, reason: 'unknown' });
    expect(checkReferral({ leads, referrals: [], program, code: 'POOJA10', phone: '+91 98765 43225' })).toMatchObject({ ok: false, reason: 'self' });
    expect(checkReferral({ leads, referrals: [], program, code: 'POOJA10', phone: '9111111111' })).toMatchObject({ ok: false, reason: 'existing' });
    expect(checkReferral({ leads, referrals: [referral({ friend: { leadId: 'x', name: 'A', phone: '9222222222', area: '' } })], program, code: 'POOJA10', phone: '9222222222' })).toMatchObject({ ok: false, reason: 'already' });
    expect(checkReferral({ leads, referrals: [], program: { ...program, enabled: false }, code: 'POOJA10', phone: '9222222222' })).toMatchObject({ ok: false, reason: 'off' });
  });

  it('gives the friend the welcome offer, or their own code when it saves more', () => {
    const base = defaultInput('cctv');
    const welcome = withWelcomeOffer(base, ctx, program, true);
    expect(welcome.input.coupon).toBe(REFERRAL_COUPON);
    expect(estimate(welcome.input, welcome.ctx).discount).toBe(500);
    const big = { ...ctx, coupons: [...ctx.coupons, { code: 'BIG', label: 'Big', type: 'flat' as const, value: 2000, maxDiscount: 2000, active: true }] };
    expect(withWelcomeOffer({ ...base, coupon: 'BIG' }, big, program, true).input.coupon).toBe('BIG');
    expect(withWelcomeOffer(base, ctx, program, false).input.coupon).toBeUndefined();
  });

  it('counts credit, used credit, lapsed credit and perks', () => {
    const old = new Date(Date.now() - 400 * 86400000).toISOString();
    const list = [referral({}), referral({ id: 'r2', status: 'redeemed' }), referral({ id: 'r3', status: 'pending', reward: 0 }), referral({ id: 'r4', earnedAt: old })];
    expect(isExpired(list[3], program)).toBe(true);
    const st = statsFor(list, '9876543225', program);
    expect(st).toMatchObject({ friends: 4, pending: 1, done: 3, available: 500, used: 500 });
    expect(st.unlocked.map((m) => m.count)).toEqual([3]);
    expect(st.next).toMatchObject({ count: 5, left: 2 });
  });
});

describe('referrals in the store', () => {
  beforeEach(() => useDB.getState().resetDemo());

  it('runs a referral from the friend’s estimate to the credit on the next job', () => {
    const db = () => useDB.getState();
    const pooja = db().leads.find((l) => l.name === 'Pooja Desai')!;
    const input = { ...defaultInput('cctv'), property: { ...defaultInput('cctv').property, area: 'Panaji' } };

    // the friend gets the welcome offer and a pending referral is recorded
    const friend = db().submitEstimate({ input, contact: { name: 'New Friend', phone: '9123456780' }, source: 'website', referral: pooja.referralCode });
    expect(friend.estimate?.discount).toBe(500);
    expect(friend.source).toBe('referral');
    const r = db().referrals.find((x) => x.friend.leadId === friend.id)!;
    expect(r).toMatchObject({ status: 'pending', code: pooja.referralCode });

    // using your own code does nothing
    const self = db().submitEstimate({ input, contact: { name: 'Pooja Desai', phone: pooja.phone }, source: 'website', referral: pooja.referralCode });
    expect(db().referrals.some((x) => x.friend.leadId === self.id)).toBe(false);

    // the friend's job is completed: Pooja earns her credit and is told on WhatsApp
    const q = db().createQuote(friend.id);
    db().setQuoteStatus(q.id, 'accepted');
    const job = db().createJob(q.id, '2026-12-30', '10:00 AM', 'Rohan Naik')!;
    db().completeJob(job.id);
    expect(db().referrals.find((x) => x.id === r.id)).toMatchObject({ status: 'earned', reward: 500 });
    expect(db().notices.some((n) => n.to === pooja.phone && n.title.startsWith('Referral reward'))).toBe(true);

    // her next quotation takes the credit off by itself; declining gives it back
    const q2 = db().createQuote(self.id);
    expect(q2.referralCredit?.amount).toBe(500);
    expect(q2.discount).toBeGreaterThanOrEqual(500);
    expect(db().referrals.find((x) => x.id === r.id)).toMatchObject({ status: 'redeemed', redeemedOn: q2.number });
    db().setQuoteStatus(q2.id, 'declined');
    expect(db().referrals.find((x) => x.id === r.id)?.status).toBe('earned');
    expect(db().quotes.find((x) => x.id === q2.id)?.referralCredit).toBeUndefined();
  });
});
