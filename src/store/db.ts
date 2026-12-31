// All the business data and what can be done with it. The admin panel runs these actions in the
// browser; with a backend, sync.ts sends what changed to the server. In the preview everything stays
// in this browser (localStorage), so the site and the panel work end to end without a server.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  AmcContract, Area, Coupon, EstimateInput, EstimatorConfig, Faq, Invoice, Job, Lead, LeadKind, LeadSource, LeadStatus, MediaItem, Notice, Package, Payment,
  PriceItem, Project, Promotion, Quote, QuoteStatus, Referral, ServiceId, Settings, SiteContent, TestReport, Testimonial, Ticket, TicketStatus,
} from '@/types';
import { SAMPLE_AREAS, SAMPLE_COUPONS, SAMPLE_ESTIMATOR, SAMPLE_PRICE_ITEMS } from '@/data/catalog';
import { DEFAULT_FAQS, DEFAULT_PACKAGES, DEFAULT_SETTINGS, SAMPLE_PROJECTS, SAMPLE_TEAM, SAMPLE_TESTIMONIALS } from '@/data/content';
import { DEFAULT_SITE, samplePromotions } from '@/data/site';
import { useFeatures } from './features';
import { deleteStored } from '@/lib/media';
import { buildDemo } from '@/data/demo';
import { estimate, type PricingContext } from '@/lib/pricing/engine';
import * as msg from '@/lib/messages';
import type { NewNotice } from '@/lib/messages';
import { linesFromEstimate, nextPayment, optionName, totalsOf } from '@/lib/quote';
import { checklistFor, devicesFromLines } from '@/lib/jobs';
import {
  availableCredits, checkReferral, phoneKey, REFERRAL_COUPON, REFERRAL_REASONS, referralCode, referralEarnedNotices, referralJoinedNotices, rewardFor, withWelcomeOffer,
} from '@/lib/referrals';
import { PREVIEW } from '@/lib/config';
import { addDays, addMonths, dayKey, formatDay, formatINR, iso, pad, sum, token, uid } from '@/lib/utils';
import { summaryNumbers } from '@/lib/insights';

export const STORAGE_KEY = 'sutar-solutions-demo';
// 2: website content, promotions and the photo library. 3: new design defaults (photos, palette). 4: referrals.
// 5: the CCTV package builder. 6: alerts with their delivery status. 7: the New Year offer.
const VERSION = 7;

type CounterKey = 'lead' | 'quote' | 'job' | 'amc' | 'ticket' | 'invoice' | 'report';

export interface DBData {
  settings: Settings;
  priceItems: PriceItem[];
  estimator: EstimatorConfig;
  areas: Area[];
  coupons: Coupon[];
  packages: Package[];
  projects: Project[];
  testimonials: Testimonial[];
  faqs: Faq[];
  leads: Lead[];
  quotes: Quote[];
  jobs: Job[];
  amc: AmcContract[];
  tickets: Ticket[];
  invoices: Invoice[];
  notices: Notice[];
  testReports: TestReport[];
  referrals: Referral[];
  counters: Record<CounterKey, number>;
  site: SiteContent;
  promotions: Promotion[];
  /** Photo library: details only. The photos themselves live in IndexedDB (src/lib/media.ts). */
  media: MediaItem[];
}

export interface ContactInput {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  message?: string;
}

export function pricingContext(s: Pick<DBData, 'priceItems' | 'estimator' | 'areas' | 'coupons'>): PricingContext {
  return { items: s.priceItems, config: s.estimator, areas: s.areas, coupons: s.coupons };
}

const NO_RECORDS = {
  leads: [], quotes: [], jobs: [], amc: [], tickets: [], invoices: [], notices: [], testReports: [], referrals: [],
  counters: { lead: 0, quote: 0, job: 0, amc: 0, ticket: 0, invoice: 0, report: 0 },
};

/**
 * The starting content. The preview adds sample jobs, reviews, technicians and practice records.
 * A live site starts with none of them, and with the offers and codes switched off, so visitors
 * never see anything made up.
 */
export function createInitialData(): DBData {
  const base = {
    settings: structuredClone(DEFAULT_SETTINGS),
    priceItems: structuredClone(SAMPLE_PRICE_ITEMS),
    estimator: structuredClone(SAMPLE_ESTIMATOR),
    areas: structuredClone(SAMPLE_AREAS),
    coupons: structuredClone(SAMPLE_COUPONS),
    packages: structuredClone(DEFAULT_PACKAGES),
    projects: PREVIEW ? structuredClone(SAMPLE_PROJECTS) : [],
    testimonials: PREVIEW ? structuredClone(SAMPLE_TESTIMONIALS) : [],
    faqs: structuredClone(DEFAULT_FAQS),
    site: structuredClone(DEFAULT_SITE),
    promotions: samplePromotions(),
    media: [] as MediaItem[],
  };
  if (PREVIEW) {
    base.settings.team = [...base.settings.team, ...structuredClone(SAMPLE_TEAM)];
    return { ...base, ...buildDemo(pricingContext(base), base.settings) };
  }
  base.coupons = base.coupons.map((c) => ({ ...c, active: false }));
  base.promotions = base.promotions.map((p) => ({ ...p, active: false }));
  return { ...base, ...structuredClone(NO_RECORDS) };
}

// With a backend, the data lives on the server: nothing is kept in this browser.
const noStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };

interface Actions {
  // ---- public website ----
  submitEstimate: (a: { input: EstimateInput; contact: ContactInput; source: LeadSource; referral?: string; kind?: 'estimate' | 'package'; packageName?: string }) => Lead;
  submitEnquiry: (a: { kind: Exclude<LeadKind, 'estimate' | 'package'>; service: ServiceId; contact: ContactInput; area: string; company?: string; attachments?: string[]; source: LeadSource }) => Lead;
  /** Actions that return a notice give the message to the customer or technician, so the panel can say how it goes out. */
  bookVisit: (leadId: string, date: string, slot: string, by?: 'customer' | 'owner') => Notice | undefined;
  cancelVisit: (leadId: string, by?: 'customer' | 'owner') => void;
  acceptQuote: (quoteId: string) => void;
  claimPayment: (quoteId: string, amount: number) => void;
  raiseTicket: (a: { name: string; phone: string; email?: string; area: string; service: ServiceId; category: string; description: string; photo?: string; reference?: string }) => Ticket;
  // ---- enquiries ----
  addManualLead: (a: { name: string; phone: string; email?: string; area: string; service: ServiceId; source: LeadSource; message?: string }) => Lead;
  updateLead: (id: string, patch: Partial<Lead>) => void;
  setLeadStatus: (id: string, status: LeadStatus, reason?: string) => void;
  markContacted: (id: string, how: string) => void;
  addLeadNote: (id: string, text: string) => void;
  deleteLead: (id: string) => void;
  // ---- quotations ----
  createQuote: (leadId?: string) => Quote;
  saveQuote: (q: Quote) => void;
  sendQuote: (id: string) => Notice | undefined;
  setQuoteStatus: (id: string, status: QuoteStatus) => void;
  deleteQuote: (id: string) => void;
  // ---- jobs ----
  createJob: (quoteId: string, date: string, slot: string, technician: string) => Job | undefined;
  updateJob: (id: string, patch: Partial<Job>) => void;
  toggleChecklist: (jobId: string, itemId: string) => void;
  completeJob: (id: string) => Notice | undefined;
  sendJobCard: (id: string) => Notice | undefined;
  // ---- AMC ----
  createAmc: (c: Omit<AmcContract, 'id' | 'number'>) => AmcContract;
  updateAmc: (id: string, patch: Partial<AmcContract>) => void;
  logAmcVisit: (id: string) => void;
  renewAmc: (id: string) => Notice | undefined;
  remindAmc: (id: string) => Notice | undefined;
  // ---- referrals ----
  /** Links an enquiry to the customer who referred it. Returns an error message, or nothing when it worked. */
  linkReferral: (leadId: string, code: string) => string | undefined;
  updateReferral: (id: string, patch: Partial<Referral>) => void;
  /** Gives the referrer their credit by hand, e.g. when the friend paid in cash without a job card. */
  markReferralEarned: (id: string, reward?: number) => Notice | undefined;
  /** Takes the customer's unused referral credit off this quotation. Returns the amount. */
  applyReferralCredit: (quoteId: string) => number;
  removeReferralCredit: (quoteId: string) => void;
  // ---- service requests ----
  updateTicket: (id: string, patch: Partial<Ticket>) => void;
  addTicketUpdate: (id: string, text: string, status?: TicketStatus) => Notice | undefined;
  // ---- invoices ----
  createInvoice: (quoteId: string) => Invoice | undefined;
  addPayment: (invoiceId: string, p: Omit<Payment, 'id'>) => void;
  remindPayment: (invoiceId: string) => Notice | undefined;
  // ---- catalogue and settings ----
  upsertPriceItem: (item: PriceItem) => void;
  deletePriceItem: (id: string) => void;
  importPriceItems: (items: PriceItem[]) => number;
  bulkAdjustRates: (category: string, percent: number) => number;
  adjustStock: (id: string, delta: number) => void;
  updateEstimator: (patch: Partial<EstimatorConfig>) => void;
  setAreas: (areas: Area[]) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  upsertPackage: (p: Package) => void;
  upsertCoupon: (c: Coupon, originalCode?: string) => void;
  deleteCoupon: (code: string) => void;
  upsertProject: (p: Project) => void;
  deleteProject: (id: string) => void;
  upsertTestimonial: (t: Testimonial) => void;
  deleteTestimonial: (id: string) => void;
  upsertFaq: (f: Faq) => void;
  deleteFaq: (id: string) => void;
  saveTestReport: (r: Omit<TestReport, 'id' | 'number'> & { id?: string; number?: string }) => TestReport;
  // ---- alerts ----
  markNoticesRead: () => void;
  markNoticeRead: (id: string) => void;
  sendDailySummary: () => void;
  /** The owner opened his own WhatsApp with this message. */
  markSentByHand: (id: string) => void;
  resetDemo: () => void;
  // ---- website ----
  /** Replaces whole sections of the site content, e.g. { home: {...} }. */
  updateSite: (patch: Partial<SiteContent>) => void;
  upsertPromotion: (p: Promotion) => void;
  deletePromotion: (id: string) => void;
  addMedia: (items: MediaItem[]) => void;
  /** Removes a photo from the library and from everywhere it was used. */
  removeMedia: (id: string) => void;
}

export type DB = DBData & Actions;

/** The email address this customer gave, on this record or on another one with the same mobile number. */
export function emailOf(s: Pick<DBData, 'leads' | 'quotes' | 'amc'>, c: { phone: string; email?: string }): string | undefined {
  const key = phoneKey(c.phone);
  if (c.email || !key) return c.email || undefined;
  return [...s.leads, ...s.quotes.map((q) => q.customer), ...s.amc.map((a) => a.customer)].find((x) => x.email && phoneKey(x.phone) === key)?.email;
}

const nowIso = () => iso();
const act = (text: string, by?: string) => ({ id: uid('ac_'), at: nowIso(), text, by });

export const useDB = create<DB>()(
  persist(
    (set, get) => {
      /** Adds messages to Alerts; the server sends them. Only the app alerts count as unread. */
      const addNotices = (list: NewNotice[]): Notice | undefined => {
        const made = msg.route(list, useFeatures.getState(), (phone) => emailOf(get(), { phone }))
          .map((n): Notice => ({ ...n, id: uid('nt_'), at: nowIso(), status: PREVIEW || n.channel === 'push' ? 'sent' : 'sending', read: n.channel !== 'push' }));
        set((s) => ({ notices: [...made, ...s.notices].slice(0, 400) }));
        return made.find((n) => n.channel === 'whatsapp') ?? made.find((n) => n.channel === 'email');
      };
      const nextNumber = (k: CounterKey) => {
        const n = get().counters[k] + 1;
        set((s) => ({ counters: { ...s.counters, [k]: n } }));
        return n;
      };
      const year = () => new Date().getFullYear();
      const patchLead = (id: string, fn: (l: Lead) => Lead) => set((s) => ({ leads: s.leads.map((l) => (l.id === id ? { ...fn(l), updatedAt: nowIso() } : l)) }));
      const tierName = (l: Lead) => (l.estimate ? optionName(l.estimate, get().estimator.tiers) : undefined);

      const announceLead = (lead: Lead) => {
        addNotices(msg.enquiryNotices(lead, get().settings, tierName(lead)));
      };

      const newLead = (fields: Omit<Lead, 'id' | 'ref' | 'token' | 'createdAt' | 'updatedAt' | 'referralCode' | 'notes' | 'activity' | 'status'> & { activityText: string }): Lead => {
        const n = nextNumber('lead');
        const { activityText, ...rest } = fields;
        // A returning customer keeps the referral code they already shared.
        const known = get().leads.find((l) => phoneKey(l.phone) === phoneKey(fields.phone))?.referralCode;
        const lead: Lead = {
          ...rest, id: uid('ld_'), ref: `SS-${year()}-${pad(n)}`, token: token(), createdAt: nowIso(), updatedAt: nowIso(),
          referralCode: known ?? referralCode(fields.name, n + 101), notes: [], activity: [act(activityText)], status: 'new',
        };
        set((s) => ({ leads: [lead, ...s.leads] }));
        return lead;
      };

      // ---- referrals ----
      const setReferral = (id: string, fn: (r: Referral) => Referral) =>
        set((s) => ({ referrals: s.referrals.map((r) => (r.id === id ? { ...fn(r), updatedAt: nowIso() } : r)) }));

      const startReferral = (referrer: Lead, friend: Lead, friendDiscount: number) => {
        const now = nowIso();
        const r: Referral = {
          id: uid('rf_'), createdAt: now, updatedAt: now, code: referrer.referralCode, referrer: { leadId: referrer.id, name: referrer.name, phone: referrer.phone },
          friend: { leadId: friend.id, name: friend.name, phone: friend.phone, area: friend.area }, friendDiscount, status: 'pending', reward: 0,
        };
        set((s) => ({ referrals: [r, ...s.referrals] }));
        patchLead(friend.id, (l) => ({ ...l, source: 'referral', referredBy: referrer.referralCode, activity: [...l.activity, act(`Referred by ${referrer.name} (code ${referrer.referralCode})`)] }));
        addNotices(referralJoinedNotices(r, get().settings));
      };

      const earn = (r: Referral, reward: number): Notice | undefined => {
        const p = get().settings.referral;
        if (reward <= 0) {
          setReferral(r.id, (x) => ({ ...x, status: 'cancelled', reward: 0, note: `The job was below the ${formatINR(p.minJobValue)} minimum` }));
          return undefined;
        }
        setReferral(r.id, (x) => ({ ...x, status: 'earned', reward, earnedAt: nowIso() }));
        return addNotices(referralEarnedNotices({ ...r, reward }, get().settings));
      };

      /** The friend's job reached the point the programme pays out on. */
      const friendMilestone = (friendLeadId: string | undefined, on: 'accepted' | 'completed', jobValue: number) => {
        if (!friendLeadId || get().settings.referral.earnOn !== on) return;
        const r = get().referrals.find((x) => x.friend.leadId === friendLeadId && x.status === 'pending');
        if (r) earn(r, rewardFor(get().settings.referral, jobValue));
      };

      const applyCredit = (quoteId: string): number => {
        const s = get();
        const q = s.quotes.find((x) => x.id === quoteId);
        if (!q || q.referralCredit || q.status === 'accepted' || q.status === 'declined' || !q.customer.phone) return 0;
        const credits = availableCredits(s.referrals, q.customer.phone, s.settings.referral);
        if (!credits.length) return 0;
        const amount = sum(credits.map((r) => r.reward));
        const ids = credits.map((r) => r.id);
        const now = nowIso();
        set((st) => ({
          quotes: st.quotes.map((x) => (x.id === quoteId ? { ...x, discount: x.discount + amount, referralCredit: { amount, ids }, updatedAt: now } : x)),
          referrals: st.referrals.map((r) => (ids.includes(r.id) ? { ...r, status: 'redeemed', redeemedAt: now, redeemedOn: q.number, updatedAt: now } : r)),
        }));
        if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, activity: [...l.activity, act(`Referral credit of ${formatINR(amount)} taken off ${q.number}`, s.settings.ownerName)] }));
        return amount;
      };

      const releaseCredit = (quoteId: string) => {
        const q = get().quotes.find((x) => x.id === quoteId);
        if (!q?.referralCredit) return;
        const { amount, ids } = q.referralCredit;
        const now = nowIso();
        set((st) => ({
          quotes: st.quotes.map((x) => (x.id === quoteId ? { ...x, discount: Math.max(0, x.discount - amount), referralCredit: undefined, updatedAt: now } : x)),
          referrals: st.referrals.map((r) => (ids.includes(r.id) && r.status === 'redeemed' ? { ...r, status: 'earned', redeemedAt: undefined, redeemedOn: undefined, updatedAt: now } : r)),
        }));
      };

      return {
        ...createInitialData(),

        // ---------------------------------------------------------------- public
        submitEstimate: ({ input, contact, source, referral, kind = 'estimate', packageName }) => {
          const s = get();
          const check = referral?.trim() ? checkReferral({ leads: s.leads, referrals: s.referrals, program: s.settings.referral, code: referral, phone: contact.phone }) : undefined;
          const offer = withWelcomeOffer(input, pricingContext(s), s.settings.referral, !!check?.ok);
          const finalInput: EstimateInput = offer.input;
          const est = estimate(finalInput, offer.ctx);
          const lead = newLead({
            kind, service: input.service, name: contact.name.trim(), phone: contact.phone, email: contact.email || undefined, area: input.property.area,
            address: contact.address || undefined, message: [packageName ? `Package: ${packageName}` : '', contact.message ?? ''].filter(Boolean).join(' · ') || undefined,
            source, input: finalInput, estimate: est, urgent: false,
            activityText: input.kit ? `CCTV package built on the website: ${est.summary}` : kind === 'package' ? `Package enquiry: ${packageName}` : 'Estimate submitted on the website',
          });
          if (check?.ok) startReferral(check.referrer, lead, finalInput.coupon === REFERRAL_COUPON ? est.discount : 0);
          else if (check) patchLead(lead.id, (l) => ({ ...l, activity: [...l.activity, act(`Referral code ${referral!.trim().toUpperCase()} not used: ${REFERRAL_REASONS[check.reason]}`)] }));
          announceLead(get().leads.find((l) => l.id === lead.id)!);
          return get().leads.find((l) => l.id === lead.id)!;
        },

        submitEnquiry: ({ kind, service, contact, area, company, attachments, source }) => {
          const lead = newLead({
            kind, service, name: contact.name.trim(), phone: contact.phone, email: contact.email || undefined, area, address: contact.address || undefined,
            company: company || undefined, message: contact.message || undefined, attachments, source, urgent: kind === 'urgent',
            activityText: kind === 'urgent' ? `Urgent request: ${contact.message ?? ''}` : kind === 'business' ? 'Business enquiry received from the website' : 'Enquiry received from the contact form',
          });
          announceLead(lead);
          return lead;
        },

        bookVisit: (leadId, date, slot, by = 'customer') => {
          patchLead(leadId, (l) => ({
            ...l, visit: { date, slot, status: 'booked' }, status: l.status === 'new' || l.status === 'contacted' ? 'visit' : l.status,
            activity: [...l.activity, act(`Site visit ${l.visit ? 'moved to' : 'booked for'} ${formatDay(date)} at ${slot}`, by === 'owner' ? get().settings.ownerName : undefined)],
          }));
          const lead = get().leads.find((l) => l.id === leadId);
          return lead?.visit && addNotices(msg.visitNotices(lead, lead.visit, get().settings, by));
        },

        cancelVisit: (leadId, by = 'customer') => {
          const lead = get().leads.find((l) => l.id === leadId);
          if (lead?.visit?.status !== 'booked') return;
          patchLead(leadId, (l) => ({ ...l, visit: { ...lead.visit!, status: 'cancelled' }, status: l.status === 'visit' ? 'contacted' : l.status, activity: [...l.activity, act('Site visit cancelled', by === 'owner' ? get().settings.ownerName : undefined)] }));
          if (by === 'customer') addNotices(msg.visitCancelledNotices(lead, lead.visit, get().settings));
        },

        acceptQuote: (quoteId) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q || q.status === 'accepted') return;
          set((s) => ({ quotes: s.quotes.map((x) => (x.id === quoteId ? { ...x, status: 'accepted', acceptedAt: nowIso(), updatedAt: nowIso() } : x)) }));
          if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, status: 'won', activity: [...l.activity, act(`Quotation ${q.number} accepted by the customer`)] }));
          friendMilestone(q.leadId, 'accepted', totalsOf(q).total);
          addNotices(msg.quoteAcceptedNotices(q, get().settings));
        },

        claimPayment: (quoteId, amount) => {
          const { quotes, jobs, invoices, settings } = get();
          const q = quotes.find((x) => x.id === quoteId);
          if (!q) return;
          const invoice = invoices.find((i) => i.quoteId === quoteId);
          const finished = jobs.find((j) => j.quoteId === quoteId)?.status === 'completed';
          const inv = nextPayment(q, invoice, finished, settings.advancePercent)?.kind === 'balance' ? invoice : undefined;
          set((s) => (inv
            ? { invoices: s.invoices.map((i) => (i.id === inv.id ? { ...i, paymentClaimedAt: nowIso() } : i)) }
            : { quotes: s.quotes.map((x) => (x.id === quoteId ? { ...x, paymentClaimedAt: nowIso() } : x)) }));
          addNotices(msg.paymentClaimedNotices(q, amount, settings, inv));
        },

        raiseTicket: ({ name, phone, email, area, service, category, description, photo, reference }) => {
          const n = nextNumber('ticket');
          const t: Ticket = {
            id: uid('tk_'), number: `SR-${pad(n)}`, token: token(), createdAt: nowIso(), customer: { name: name.trim(), phone, email: email?.trim() || undefined, area }, service, category, description, photo, reference,
            status: 'open', updates: [],
          };
          set((s) => ({ tickets: [t, ...s.tickets] }));
          addNotices(msg.ticketNotices(t, get().settings));
          return t;
        },

        // ---------------------------------------------------------------- enquiries
        addManualLead: ({ name, phone, email, area, service, source, message }) =>
          newLead({ kind: 'contact', service, name: name.trim(), phone, email: email?.trim() || undefined, area, message, source, urgent: false, activityText: `Enquiry added by ${get().settings.ownerName} (${source})` }),

        updateLead: (id, patch) => patchLead(id, (l) => ({ ...l, ...patch })),

        setLeadStatus: (id, status, reason) =>
          patchLead(id, (l) => ({ ...l, status, lostReason: status === 'lost' ? reason ?? l.lostReason : l.lostReason, activity: [...l.activity, act(status === 'lost' ? `Marked lost${reason ? `: ${reason}` : ''}` : `Status changed to ${status}`, get().settings.ownerName)] })),

        markContacted: (id, how) =>
          patchLead(id, (l) => ({ ...l, contactedAt: l.contactedAt ?? nowIso(), status: l.status === 'new' ? 'contacted' : l.status, activity: [...l.activity, act(how, get().settings.ownerName)] })),

        addLeadNote: (id, text) => patchLead(id, (l) => ({ ...l, notes: [...l.notes, act(text, get().settings.ownerName)] })),

        deleteLead: (id) => set((s) => ({ leads: s.leads.filter((l) => l.id !== id) })),

        // ---------------------------------------------------------------- quotations
        createQuote: (leadId) => {
          const s = get();
          const lead = leadId ? s.leads.find((l) => l.id === leadId) : undefined;
          const n = nextNumber('quote');
          const q: Quote = {
            id: uid('qt_'), number: `QT-${year()}-${pad(n)}`, token: lead?.token ?? token(), leadId: lead?.id, service: lead?.service ?? 'cctv',
            title: lead?.estimate?.summary ?? (lead ? `${lead.service === 'cctv' ? 'CCTV' : lead.service === 'electrical' ? 'Electrical' : 'Security'} work` : 'New quotation'),
            customer: lead ? { name: lead.company ? `${lead.name} (${lead.company})` : lead.name, phone: lead.phone, email: lead.email, area: lead.area, address: lead.address } : { name: '', phone: '', area: s.areas[0]?.name ?? '' },
            gstIncluded: lead?.estimate ? lead.estimate.gstIncluded : s.estimator.pricesIncludeGst,
            lines: lead?.estimate ? linesFromEstimate(lead.estimate) : [], discount: lead?.estimate?.discount ?? 0, createdAt: nowIso(), updatedAt: nowIso(),
            validDays: s.settings.quoteValidDays, status: 'draft', version: 1, versions: [], notes: '',
          };
          set((st) => ({ quotes: [q, ...st.quotes] }));
          if (lead) patchLead(lead.id, (l) => ({ ...l, quoteId: q.id, activity: [...l.activity, act(`Quotation ${q.number} drafted`, s.settings.ownerName)] }));
          // A returning customer's referral credit comes off their next job automatically.
          if (lead) applyCredit(q.id);
          return get().quotes.find((x) => x.id === q.id) ?? q;
        },

        saveQuote: (q) =>
          set((s) => {
            const prev = s.quotes.find((x) => x.id === q.id);
            let next = { ...q, updatedAt: nowIso() };
            if (prev && prev.status === 'sent') {
              const before = totalsOf(prev).total;
              const after = totalsOf(q).total;
              if (before !== after) next = { ...next, version: prev.version + 1, versions: [...prev.versions, { version: prev.version + 1, at: nowIso(), total: after }] };
            }
            return { quotes: s.quotes.map((x) => (x.id === q.id ? next : x)) };
          }),

        sendQuote: (id) => {
          const q0 = get().quotes.find((x) => x.id === id);
          if (!q0) return undefined;
          const total = totalsOf(q0).total;
          set((s) => ({
            quotes: s.quotes.map((x) => (x.id === id ? { ...x, status: x.status === 'accepted' ? 'accepted' : 'sent', sentAt: nowIso(), updatedAt: nowIso(), versions: x.versions.length ? x.versions : [{ version: 1, at: nowIso(), total }] } : x)),
          }));
          const q = get().quotes.find((x) => x.id === id)!;
          if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, status: l.status === 'won' ? 'won' : 'quoted', activity: [...l.activity, act(`Quotation ${q.number} sent to the customer`, get().settings.ownerName)] }));
          return addNotices(msg.toCustomer(msg.quotationMessage(q, get().settings), q.customer, `Quotation ${q.number} to ${q.customer.name}`));
        },

        setQuoteStatus: (id, status) => {
          set((s) => ({ quotes: s.quotes.map((x) => (x.id === id ? { ...x, status, acceptedAt: status === 'accepted' ? x.acceptedAt ?? nowIso() : x.acceptedAt, updatedAt: nowIso() } : x)) }));
          const q = get().quotes.find((x) => x.id === id);
          if (q?.leadId && (status === 'accepted' || status === 'declined')) {
            patchLead(q.leadId, (l) => ({ ...l, status: status === 'accepted' ? 'won' : 'lost', activity: [...l.activity, act(`Quotation ${q.number} marked ${status}`, get().settings.ownerName)] }));
          }
          if (q && status === 'accepted') friendMilestone(q.leadId, 'accepted', totalsOf(q).total);
          // Credit on a declined quotation goes back to the customer.
          if (status === 'declined') releaseCredit(id);
        },

        deleteQuote: (id) => {
          releaseCredit(id);
          set((s) => ({ quotes: s.quotes.filter((q) => q.id !== id), leads: s.leads.map((l) => (l.quoteId === id ? { ...l, quoteId: undefined } : l)) }));
        },

        // ---------------------------------------------------------------- jobs
        createJob: (quoteId, date, slot, technician) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q) return undefined;
          const n = nextNumber('job');
          const t = totalsOf(q);
          const job: Job = {
            id: uid('jb_'), number: `JB-${pad(n)}`, quoteId, leadId: q.leadId, service: q.service, title: q.title, customer: { ...q.customer }, date, slot, technician,
            status: 'scheduled', checklist: checklistFor(q.service), devices: devicesFromLines(q.lines), value: t.total, materialsCost: t.cost, notes: '',
          };
          set((s) => ({ jobs: [job, ...s.jobs] }));
          if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, activity: [...l.activity, act(`Job ${job.number} planned for ${formatDay(date)} with ${technician}`, get().settings.ownerName)] }));
          return job;
        },

        updateJob: (id, patch) => set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),

        toggleChecklist: (jobId, itemId) =>
          set((s) => ({ jobs: s.jobs.map((j) => (j.id === jobId ? { ...j, status: j.status === 'scheduled' ? 'in-progress' : j.status, checklist: j.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)) } : j)) })),

        completeJob: (id) => {
          set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, status: 'completed', completedAt: nowIso(), checklist: j.checklist.map((c) => ({ ...c, done: true })) } : j)) }));
          const job = get().jobs.find((j) => j.id === id);
          if (!job) return undefined;
          const lead = job.leadId ? get().leads.find((l) => l.id === job.leadId) : undefined;
          if (lead) patchLead(lead.id, (l) => ({ ...l, status: 'won', activity: [...l.activity, act(`Job ${job.number} completed and handed over`, job.technician)] }));
          const sent = addNotices(msg.toCustomer(msg.jobDoneMessage(job, get().settings, lead?.token), job.customer, `Handover and review request to ${job.customer.name}`));
          friendMilestone(job.leadId, 'completed', job.value);
          return sent;
        },
        sendJobCard: (id) => {
          const job = get().jobs.find((j) => j.id === id);
          const tech = job && get().settings.team.find((t) => t.name === job.technician);
          return job && (tech?.phone || tech?.email) ? addNotices(msg.jobCardNotices(job, tech, get().settings)) : undefined;
        },

        // ---------------------------------------------------------------- referrals
        linkReferral: (leadId, code) => {
          const s = get();
          const lead = s.leads.find((l) => l.id === leadId);
          if (!lead) return 'That enquiry no longer exists.';
          if (s.referrals.some((r) => r.friend.leadId === leadId && r.status !== 'cancelled')) return 'This enquiry is already linked to a referral.';
          const check = checkReferral({ leads: s.leads.filter((l) => l.id !== leadId), referrals: s.referrals, program: { ...s.settings.referral, enabled: true }, code, phone: lead.phone });
          if (!check.ok) return REFERRAL_REASONS[check.reason];
          startReferral(check.referrer, lead, 0);
          return undefined;
        },
        updateReferral: (id, patch) => setReferral(id, (r) => ({ ...r, ...patch })),
        markReferralEarned: (id, reward) => {
          const s = get();
          const r = s.referrals.find((x) => x.id === id);
          if (!r || r.status === 'redeemed') return undefined;
          const q = s.quotes.find((x) => x.leadId === r.friend.leadId && x.status === 'accepted');
          const value = q ? totalsOf(q).total : s.leads.find((l) => l.id === r.friend.leadId)?.estimate?.total ?? 0;
          // Given by hand, so the minimum job value does not apply.
          return earn(r, reward ?? rewardFor({ ...s.settings.referral, minJobValue: 0 }, value));
        },
        applyReferralCredit: (quoteId) => applyCredit(quoteId),
        removeReferralCredit: (quoteId) => releaseCredit(quoteId),

        // ---------------------------------------------------------------- AMC
        createAmc: (c) => {
          const n = nextNumber('amc');
          const contract: AmcContract = { ...c, id: uid('am_'), number: `AMC-${pad(n)}` };
          set((s) => ({ amc: [contract, ...s.amc] }));
          return contract;
        },
        updateAmc: (id, patch) => set((s) => ({ amc: s.amc.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
        logAmcVisit: (id) =>
          set((s) => ({
            amc: s.amc.map((a) => (a.id === id ? { ...a, visitsDone: a.visitsDone + 1, nextVisit: dayKey(addMonths(a.nextVisit < dayKey() ? new Date() : a.nextVisit, Math.max(1, Math.round(12 / a.visitsPerYear)))) } : a)),
          })),
        renewAmc: (id) => {
          set((s) => ({
            amc: s.amc.map((a) => {
              if (a.id !== id) return a;
              const start = a.end < dayKey() ? dayKey() : a.end;
              return { ...a, start, end: dayKey(addMonths(start, 12)), visitsDone: 0, nextVisit: dayKey(addMonths(start, Math.max(1, Math.round(12 / a.visitsPerYear)))) };
            }),
          }));
          const a = get().amc.find((x) => x.id === id);
          return a && addNotices(msg.toCustomer(msg.amcRenewedMessage(a, get().settings), a.customer, `AMC renewed for ${a.customer.name}`));
        },
        remindAmc: (id) => {
          const a = get().amc.find((x) => x.id === id);
          return a && addNotices(msg.toCustomer(msg.amcReminderMessage(a, get().settings), a.customer, `AMC reminder to ${a.customer.name}`));
        },

        // ---------------------------------------------------------------- service requests
        updateTicket: (id, patch) => set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
        addTicketUpdate: (id, text, status) => {
          set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: status ?? t.status, updates: [...t.updates, act(text, get().settings.ownerName)] } : t)) }));
          const t = get().tickets.find((x) => x.id === id);
          return t && addNotices(msg.ticketUpdateNotices(t, text, get().settings));
        },

        // ---------------------------------------------------------------- invoices
        createInvoice: (quoteId) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q) return undefined;
          const existing = get().invoices.find((i) => i.quoteId === quoteId);
          if (existing) return existing;
          const n = nextNumber('invoice');
          const inv: Invoice = {
            id: uid('iv_'), number: `INV-${year()}-${pad(n)}`, quoteId, jobId: get().jobs.find((j) => j.quoteId === quoteId)?.id, customer: { ...q.customer },
            gstIncluded: q.gstIncluded, lines: q.lines.map((l) => ({ ...l })), discount: q.discount, date: dayKey(), dueDate: dayKey(addDays(new Date(), 7)), payments: [],
          };
          set((s) => ({ invoices: [inv, ...s.invoices] }));
          return inv;
        },
        addPayment: (invoiceId, p) => set((s) => ({ invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, payments: [...i.payments, { ...p, id: uid('py_') }], paymentClaimedAt: undefined } : i)) })),
        remindPayment: (invoiceId) => {
          const inv = get().invoices.find((i) => i.id === invoiceId);
          if (!inv) return undefined;
          const page = get().quotes.find((q) => q.id === inv.quoteId)?.token;
          set((s) => ({ invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, remindedAt: nowIso() } : i)) }));
          return addNotices(msg.toCustomer(msg.paymentReminderMessage(inv, get().settings, page), inv.customer, `Payment reminder to ${inv.customer.name}`));
        },

        // ---------------------------------------------------------------- catalogue and settings
        upsertPriceItem: (item) => set((s) => ({ priceItems: s.priceItems.some((i) => i.id === item.id) ? s.priceItems.map((i) => (i.id === item.id ? item : i)) : [...s.priceItems, item] })),
        deletePriceItem: (id) => set((s) => ({ priceItems: s.priceItems.filter((i) => i.id !== id) })),
        importPriceItems: (items) => {
          let changed = 0;
          set((s) => {
            const list = [...s.priceItems];
            for (const it of items) {
              const idx = list.findIndex((x) => (it.id && x.id === it.id) || (x.key === it.key && x.tier === it.tier));
              if (idx >= 0) list[idx] = { ...list[idx], ...it, id: list[idx].id };
              else list.push({ ...it, id: it.id || uid('itm_') });
              changed++;
            }
            return { priceItems: list };
          });
          return changed;
        },
        bulkAdjustRates: (category, percent) => {
          let n = 0;
          set((s) => ({
            priceItems: s.priceItems.map((i) => {
              if (category !== 'all' && i.category !== category) return i;
              n++;
              return { ...i, rate: Math.round(i.rate * (1 + percent / 100)) };
            }),
          }));
          return n;
        },
        adjustStock: (id, delta) => set((s) => ({ priceItems: s.priceItems.map((i) => (i.id === id ? { ...i, stock: Math.max(0, i.stock + delta) } : i)) })),
        updateEstimator: (patch) => set((s) => ({ estimator: { ...s.estimator, ...patch } })),
        setAreas: (areas) => set({ areas }),
        updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
        upsertPackage: (p) => set((s) => ({ packages: s.packages.some((x) => x.id === p.id) ? s.packages.map((x) => (x.id === p.id ? p : x)) : [...s.packages, p] })),
        upsertCoupon: (c, originalCode) =>
          set((s) => {
            const key = (originalCode ?? c.code).toUpperCase();
            const exists = s.coupons.some((x) => x.code.toUpperCase() === key);
            return { coupons: exists ? s.coupons.map((x) => (x.code.toUpperCase() === key ? { ...c, code: c.code.toUpperCase() } : x)) : [...s.coupons, { ...c, code: c.code.toUpperCase() }] };
          }),
        deleteCoupon: (code) => set((s) => ({ coupons: s.coupons.filter((c) => c.code !== code) })),
        upsertProject: (p) => set((s) => ({ projects: s.projects.some((x) => x.id === p.id) ? s.projects.map((x) => (x.id === p.id ? p : x)) : [p, ...s.projects] })),
        deleteProject: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
        upsertTestimonial: (t) => set((s) => ({ testimonials: s.testimonials.some((x) => x.id === t.id) ? s.testimonials.map((x) => (x.id === t.id ? t : x)) : [t, ...s.testimonials] })),
        deleteTestimonial: (id) => set((s) => ({ testimonials: s.testimonials.filter((t) => t.id !== id) })),
        upsertFaq: (f) => set((s) => ({ faqs: s.faqs.some((x) => x.id === f.id) ? s.faqs.map((x) => (x.id === f.id ? f : x)) : [...s.faqs, f] })),
        deleteFaq: (id) => set((s) => ({ faqs: s.faqs.filter((f) => f.id !== id) })),
        saveTestReport: (r) => {
          if (r.id) {
            const updated = { ...r, id: r.id, number: r.number ?? '' } as TestReport;
            set((s) => ({ testReports: s.testReports.map((x) => (x.id === r.id ? updated : x)) }));
            return updated;
          }
          const n = nextNumber('report');
          const report: TestReport = { ...r, id: uid('tr_'), number: `TR-${pad(n)}` };
          set((s) => ({ testReports: [report, ...s.testReports] }));
          return report;
        },

        // ---------------------------------------------------------------- alerts
        markNoticesRead: () => set((s) => ({ notices: s.notices.map((n) => (n.read ? n : { ...n, read: true })) })),
        markNoticeRead: (id) => set((s) => ({ notices: s.notices.map((n) => (n.id === id && !n.read ? { ...n, read: true } : n)) })),
        sendDailySummary: () => {
          const s = get();
          addNotices([msg.dailySummaryNotice(summaryNumbers(s), s.settings)]);
        },
        markSentByHand: (id) => set((s) => ({ notices: s.notices.map((n) => (n.id === id ? { ...n, status: 'manual', error: undefined } : n)) })),
        // Uploaded photos are the owner's own work, so a reset keeps the library.
        // Preview only: with a backend this would wipe the real records.
        resetDemo: () => { if (PREVIEW) set({ ...createInitialData(), media: get().media }); },

        // ---------------------------------------------------------------- website
        updateSite: (patch) => set((s) => ({ site: { ...s.site, ...patch } })),
        upsertPromotion: (p) => set((s) => ({ promotions: s.promotions.some((x) => x.id === p.id) ? s.promotions.map((x) => (x.id === p.id ? p : x)) : [p, ...s.promotions] })),
        deletePromotion: (id) => set((s) => ({ promotions: s.promotions.filter((p) => p.id !== id) })),
        addMedia: (items) => set((s) => ({ media: [...items, ...s.media] })),
        removeMedia: (id) => {
          const ref = `idb:${id}`;
          const drop = (r?: string) => (r === ref ? undefined : r);
          set((s) => ({
            media: s.media.filter((m) => m.id !== id),
            projects: s.projects.map((p) => ({ ...p, images: p.images.filter((r) => r !== ref) })),
            promotions: s.promotions.map((p) => ({ ...p, image: drop(p.image) })),
            site: {
              ...s.site,
              home: { ...s.site.home, image: drop(s.site.home.image) },
              about: { ...s.site.about, photo: drop(s.site.about.photo), gallery: s.site.about.gallery.filter((r) => r !== ref) },
              services: {
                cctv: { ...s.site.services.cctv, image: drop(s.site.services.cctv.image) },
                electrical: { ...s.site.services.electrical, image: drop(s.site.services.electrical.image) },
                security: { ...s.site.services.security, image: drop(s.site.services.security.image) },
              },
            },
          }));
          void deleteStored(id).catch(() => undefined);
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: VERSION,
      storage: createJSONStorage(() => (PREVIEW ? localStorage : noStorage)),
      partialize: (s) => {
        // functions are dropped by JSON; keep only data
        const { settings, priceItems, estimator, areas, coupons, packages, projects, testimonials, faqs, leads, quotes, jobs, amc, tickets, invoices, notices, testReports, referrals, counters, site, promotions, media } = s;
        return { settings, priceItems, estimator, areas, coupons, packages, projects, testimonials, faqs, leads, quotes, jobs, amc, tickets, invoices, notices, testReports, referrals, counters, site, promotions, media };
      },
      // Older preview data predates the current defaults: start fresh, but keep any uploaded photos.
      migrate: (persisted) => {
        const fresh = createInitialData();
        const media = (persisted as Partial<DBData> | undefined)?.media;
        return Array.isArray(media) ? { ...fresh, media } : fresh;
      },
    },
  ),
);

/** Finds everything a customer's private link can show. */
export function findByToken(s: DBData, t: string) {
  const lead = s.leads.find((l) => l.token === t);
  // A draft stays with the owner until it is sent.
  const quote = s.quotes.find((q) => q.status !== 'draft' && (q.token === t || q.id === lead?.quoteId));
  const job = quote ? s.jobs.find((j) => j.quoteId === quote.id) : s.jobs.find((j) => lead && j.leadId === lead.id);
  const invoice = quote ? s.invoices.find((i) => i.quoteId === quote.id) : undefined;
  const amc = job ? s.amc.find((a) => a.jobId === job.id) : undefined;
  const tickets = s.tickets.filter((tk) => lead && tk.customer.phone === lead.phone);
  return { lead, quote, job, invoice, amc, tickets };
}
