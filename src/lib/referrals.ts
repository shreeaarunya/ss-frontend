// The referral programme. A customer shares their code; the friend gets a welcome offer on their
// first job; once the friend's work is done, the customer earns credit that comes off their next
// job. Pure functions, shared with the backend (copied by `npm run sync-shared`).
import type { Coupon, EstimateInput, Lead, Referral, ReferralProgram, Settings } from '@/types';
import { estimate, type PricingContext } from './pricing/engine';
import { referralMessage, siteUrl, toCustomer, type NewNotice } from './messages';
import { formatINR, sum } from './utils';

/** The estimator applies the welcome offer as this coupon code. */
export const REFERRAL_COUPON = 'REFERRAL';

export function referralCode(name: string, n: number): string {
  const base = name.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 6) || 'FRIEND';
  return `${base}${((n * 37 + 11) % 90) + 10}`;
}

/** Customers are recognised by their mobile number: the last 10 digits. */
export const phoneKey = (phone: string) => phone.replace(/\D/g, '').slice(-10);

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function findReferrer(leads: Lead[], code?: string): Lead | undefined {
  const c = code?.trim().toUpperCase();
  if (!c) return undefined;
  return leads.find((l) => l.referralCode.toUpperCase() === c);
}

export type ReferralCheck =
  | { ok: true; referrer: Lead }
  | { ok: false; referrer?: Lead; reason: 'off' | 'unknown' | 'self' | 'existing' | 'already' };

/** Whether a code can be used by the person with this phone number. */
export function checkReferral(a: { leads: Lead[]; referrals: Referral[]; program: ReferralProgram; code?: string; phone: string }): ReferralCheck {
  if (!a.program.enabled) return { ok: false, reason: 'off' };
  const referrer = findReferrer(a.leads, a.code);
  if (!referrer) return { ok: false, reason: 'unknown' };
  const me = phoneKey(a.phone);
  if (phoneKey(referrer.phone) === me) return { ok: false, referrer, reason: 'self' };
  if (a.leads.some((l) => phoneKey(l.phone) === me && l.status === 'won')) return { ok: false, referrer, reason: 'existing' };
  if (a.referrals.some((r) => phoneKey(r.friend.phone) === me && r.status !== 'cancelled')) return { ok: false, referrer, reason: 'already' };
  return { ok: true, referrer };
}

export const REFERRAL_REASONS: Record<Exclude<ReferralCheck, { ok: true }>['reason'], string> = {
  off: 'Referrals are paused right now.',
  unknown: 'We could not find that referral code.',
  self: 'You cannot use your own referral code.',
  existing: 'Referral offers are for new customers.',
  already: 'This number has already been referred.',
};

export function offerText(o: ReferralProgram['friendOffer']): string {
  if (o.type === 'flat') return formatINR(o.value);
  return `${o.value}%${o.max > 0 ? ` (up to ${formatINR(o.max)})` : ''}`;
}

export function rewardText(p: ReferralProgram): string {
  if (p.reward.type === 'flat') return formatINR(p.reward.value);
  return `${p.reward.value}% of their job${p.reward.max > 0 ? ` (up to ${formatINR(p.reward.max)})` : ''}`;
}

/** One line for the website: what the friend gets and what the customer gets. */
export function describeProgram(p: ReferralProgram): string {
  return `Your friend gets ${offerText(p.friendOffer)} off their first job. When their work is ${p.earnOn === 'accepted' ? 'confirmed' : 'done'}, you get ${rewardText(p)} off your next job with us.`;
}

/** The rules worked out from the programme's values, followed by the owner's own terms. */
export function rulesFor(p: ReferralProgram): string[] {
  const days = p.expiryDays;
  return [
    `Your friend gets ${offerText(p.friendOffer)} off their first job.`,
    `You get ${rewardText(p)} in credit when their work is ${p.earnOn === 'accepted' ? 'confirmed' : 'done'}${p.minJobValue > 0 ? `, on jobs of ${formatINR(p.minJobValue)} or more` : ''}.`,
    ...(days > 0 ? [`Credit stays valid for ${days % 365 === 0 ? `${days / 365} year${days === 365 ? '' : 's'}` : `${days} days`} after you earn it.`] : []),
    ...p.terms,
  ];
}

/** The friend's welcome offer, as a coupon the estimator understands. */
export function welcomeCoupon(p: ReferralProgram): Coupon {
  return { code: REFERRAL_COUPON, label: `Referral offer: ${offerText(p.friendOffer)} off your first job`, type: p.friendOffer.type, value: p.friendOffer.value, maxDiscount: p.friendOffer.max, active: true };
}

/** The estimate inputs with the better offer: the visitor's own code or the referral welcome offer. */
export function withWelcomeOffer(input: EstimateInput, ctx: PricingContext, p: ReferralProgram, eligible: boolean): { input: EstimateInput; ctx: PricingContext } {
  if (!eligible || !p.enabled || p.friendOffer.value <= 0) return { input: input.coupon === REFERRAL_COUPON ? { ...input, coupon: undefined } : input, ctx };
  const withOffer: PricingContext = { ...ctx, coupons: [...ctx.coupons.filter((c) => c.code !== REFERRAL_COUPON), welcomeCoupon(p)] };
  const welcome = { ...input, coupon: REFERRAL_COUPON };
  if (!input.coupon || input.coupon === REFERRAL_COUPON) return { input: welcome, ctx: withOffer };
  const mine = estimate(input, withOffer).discount;
  const theirs = estimate(welcome, withOffer).discount;
  return { input: theirs > mine ? welcome : input, ctx: withOffer };
}

/** Credit earned for a friend's job of this value. */
export function rewardFor(p: ReferralProgram, jobValue: number): number {
  if (jobValue < p.minJobValue) return 0;
  const raw = p.reward.type === 'flat' ? p.reward.value : Math.round((jobValue * p.reward.value) / 100);
  return Math.max(0, p.reward.max > 0 ? Math.min(raw, p.reward.max) : raw);
}

export function expiresOn(r: Referral, p: ReferralProgram): Date | undefined {
  if (!r.earnedAt || p.expiryDays <= 0) return undefined;
  return new Date(new Date(r.earnedAt).getTime() + p.expiryDays * 86400000);
}

export function isExpired(r: Referral, p: ReferralProgram, now = Date.now()): boolean {
  const end = r.status === 'earned' ? expiresOn(r, p) : undefined;
  return !!end && end.getTime() < now;
}

/** Earned credit not yet used or expired, oldest first. */
export function availableCredits(referrals: Referral[], phone: string, p: ReferralProgram, now = Date.now()): Referral[] {
  const key = phoneKey(phone);
  return referrals
    .filter((r) => r.status === 'earned' && r.reward > 0 && phoneKey(r.referrer.phone) === key && !isExpired(r, p, now))
    .sort((a, b) => (a.earnedAt ?? '').localeCompare(b.earnedAt ?? ''));
}

export interface ReferralStats {
  /** Friends who used the code, not counting cancelled ones. */
  friends: number;
  /** Friends whose work is not done yet. */
  pending: number;
  /** Friends whose work is done. */
  done: number;
  available: number;
  used: number;
  unlocked: ReferralProgram['milestones'];
  next?: ReferralProgram['milestones'][number] & { left: number };
}

export function statsFor(referrals: Referral[], phone: string, p: ReferralProgram, now = Date.now()): ReferralStats {
  const key = phoneKey(phone);
  const mine = referrals.filter((r) => phoneKey(r.referrer.phone) === key && r.status !== 'cancelled');
  const done = mine.filter((r) => r.status === 'earned' || r.status === 'redeemed').length;
  const milestones = [...p.milestones].sort((a, b) => a.count - b.count);
  const next = milestones.find((m) => m.count > done);
  return {
    friends: mine.length,
    pending: mine.filter((r) => r.status === 'pending').length,
    done,
    available: sum(availableCredits(referrals, phone, p, now).map((r) => r.reward)),
    used: sum(mine.filter((r) => r.status === 'redeemed').map((r) => r.reward)),
    unlocked: milestones.filter((m) => m.count <= done),
    next: next ? { ...next, left: next.count - done } : undefined,
  };
}

/** The link a customer shares. */
export const referralLink = (s: Settings, code: string) => `${siteUrl(s)}/r/${encodeURIComponent(code)}`;

export function shareText(s: Settings, code: string): string {
  return `I got my work done by ${s.businessName} and they were great. Use my code ${code} for ${offerText(s.referral.friendOffer)} off your first job: ${referralLink(s, code)}`;
}

// ---- messages to the customer who referred -----------------------------------------------------

export function referralJoinedNotices(r: Referral, s: Settings): NewNotice[] {
  const m = referralMessage(
    r.referrer.name, `${firstName(r.friend.name)} used your referral code`, r.code,
    `${firstName(r.friend.name)} just asked us for an estimate with your code. Thank you! Once the work is ${s.referral.earnOn === 'accepted' ? 'confirmed' : 'done'}, you get ${rewardText(s.referral)} off your next job`, s,
  );
  return toCustomer(m, { phone: r.referrer.phone }, `Referral update to ${r.referrer.name}`);
}

export function referralEarnedNotices(r: Referral, s: Settings): NewNotice[] {
  const m = referralMessage(
    r.referrer.name, `You earned ${formatINR(r.reward)} off your next job`, r.code,
    `${firstName(r.friend.name)}’s work is ${s.referral.earnOn === 'accepted' ? 'confirmed' : 'done'}, so you have ${formatINR(r.reward)} off your next job with us. It comes off your next quotation by itself`, s,
  );
  return toCustomer(m, { phone: r.referrer.phone }, `Referral reward to ${r.referrer.name}`);
}
