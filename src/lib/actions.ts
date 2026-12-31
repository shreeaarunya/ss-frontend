// What visitors and customers can do on the website. In the preview these run on the local data;
// with a backend they are API calls, and the records that come back are merged into the store so
// every page reads them the same way.
import type { Lead, Ticket } from '@/types';
import { PREVIEW } from './config';
import { api } from './api';
import { useDB, type DB } from '@/store/db';
import { toast } from '@/store/ui';
import { mergeRecords, type Records } from '@/store/sync';
import { checkReferral, firstName, offerText } from './referrals';

export interface ReferralLookup {
  valid: boolean;
  /** The referrer's first name, to greet the friend. */
  name?: string;
  offer?: string;
}

/** Runs an action; when it fails (no connection, a slot just taken…) the visitor sees why. */
export function attempt<T>(p: Promise<T>, onDone: (v: T) => void, onFail?: () => void): void {
  p.then(onDone).catch((e: unknown) => {
    onFail?.();
    toast({ tone: 'error', title: 'That did not go through', description: e instanceof Error ? e.message : 'Please try again.' });
  });
}

export async function lookupReferral(code: string): Promise<ReferralLookup> {
  const c = code.trim().toUpperCase();
  if (!c) return { valid: false };
  if (!PREVIEW) return api<ReferralLookup>(`/public/referral/${encodeURIComponent(c)}`);
  const s = useDB.getState();
  // A phone number nobody has used, so only the code itself is checked here.
  const check = checkReferral({ leads: s.leads, referrals: s.referrals, program: s.settings.referral, code: c, phone: '0000000000' });
  return check.ok ? { valid: true, name: firstName(check.referrer.name), offer: offerText(s.settings.referral.friendOffer) } : { valid: false };
}

export async function submitEstimate(a: Parameters<DB['submitEstimate']>[0]): Promise<Lead> {
  if (PREVIEW) return useDB.getState().submitEstimate(a);
  const { lead } = await api<{ lead: Lead }>('/public/estimate', { body: a });
  mergeRecords({ leads: [lead] });
  return lead;
}

export async function submitEnquiry(a: Parameters<DB['submitEnquiry']>[0]): Promise<Lead> {
  if (PREVIEW) return useDB.getState().submitEnquiry(a);
  const { lead } = await api<{ lead: Lead }>('/public/enquiry', { body: a });
  mergeRecords({ leads: [lead] });
  return lead;
}

export async function raiseTicket(a: Parameters<DB['raiseTicket']>[0]): Promise<Ticket> {
  if (PREVIEW) return useDB.getState().raiseTicket(a);
  const { ticket } = await api<{ ticket: Ticket }>('/public/tickets', { body: a });
  mergeRecords({ tickets: [ticket] });
  return ticket;
}

/** Live mode only: a request is found by its number plus the phone it was raised with. */
export async function findTicket(number: string, phone: string): Promise<Ticket> {
  const { ticket } = await api<{ ticket: Ticket }>(`/public/tickets/${encodeURIComponent(number)}?phone=${encodeURIComponent(phone)}`);
  mergeRecords({ tickets: [ticket] });
  return ticket;
}

// ---- the customer's private page: everything goes through their link (token) ------------------

const hubPath = (token: string) => `/public/hub/${encodeURIComponent(token)}`;

/** Loads what a customer's link shows. Returns false when the link is not valid. */
export async function loadHub(token: string): Promise<boolean> {
  if (PREVIEW) return true;
  try {
    mergeRecords(await api<Records>(hubPath(token)));
    return true;
  } catch {
    return false;
  }
}

export async function bookVisit(token: string, leadId: string, date: string, slot: string): Promise<void> {
  if (PREVIEW) return void useDB.getState().bookVisit(leadId, date, slot);
  mergeRecords(await api<Records>(`${hubPath(token)}/visit`, { body: { date, slot } }));
}

export async function cancelVisit(token: string, leadId: string): Promise<void> {
  if (PREVIEW) return useDB.getState().cancelVisit(leadId);
  mergeRecords(await api<Records>(`${hubPath(token)}/visit`, { method: 'DELETE' }));
}

export async function acceptQuote(token: string, quoteId: string): Promise<void> {
  if (PREVIEW) return useDB.getState().acceptQuote(quoteId);
  mergeRecords(await api<Records>(`${hubPath(token)}/accept`, { body: { quoteId } }));
}

export async function claimPayment(token: string, quoteId: string, amount: number): Promise<void> {
  if (PREVIEW) return useDB.getState().claimPayment(quoteId, amount);
  mergeRecords(await api<Records>(`${hubPath(token)}/payment`, { body: { quoteId, amount } }));
}

/** Booked visits and open jobs, so visitors only see free times. Empty in the preview, where the store has them. */
export async function busySlots(token?: string): Promise<{ date: string; slot: string }[]> {
  if (PREVIEW) return [];
  return api(`/public/busy${token ? `?token=${encodeURIComponent(token)}` : ''}`);
}
