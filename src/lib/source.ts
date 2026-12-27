// Remembers where a visitor came from (Google, Instagram, WhatsApp, a referral
// link) so every enquiry is tagged with its source in the admin reports.
import type { LeadSource } from '@/types';

const KEY = 'sutar-src';
const REF = 'sutar-ref';

const UTM: Record<string, LeadSource> = {
  google: 'google', gads: 'google', instagram: 'instagram', ig: 'instagram', facebook: 'facebook', fb: 'facebook', whatsapp: 'whatsapp', wa: 'whatsapp', referral: 'referral',
};

export function captureSource(): void {
  try {
    const p = new URLSearchParams(window.location.search);
    const ref = p.get('ref');
    if (ref) sessionStorage.setItem(REF, ref.toUpperCase());
    if (sessionStorage.getItem(KEY) && !ref) return;
    const utm = (p.get('utm_source') || p.get('src') || '').toLowerCase();
    let src: LeadSource = 'website';
    if (ref) src = 'referral';
    else if (UTM[utm]) src = UTM[utm];
    else if (p.get('gclid')) src = 'google';
    else {
      const r = document.referrer;
      if (/google\./.test(r)) src = 'google';
      else if (/instagram\./.test(r)) src = 'instagram';
      else if (/facebook\.|fb\.com/.test(r)) src = 'facebook';
      else if (/whatsapp|wa\.me/.test(r)) src = 'whatsapp';
    }
    sessionStorage.setItem(KEY, src);
  } catch {
    // storage blocked: every enquiry is tagged "website"
  }
}

export function getSource(): LeadSource {
  try {
    return (sessionStorage.getItem(KEY) as LeadSource) || 'website';
  } catch {
    return 'website';
  }
}

/** A friend opened a referral link (/r/CODE): their enquiry is tagged and the code is filled in. */
export function rememberReferral(code: string): void {
  try {
    sessionStorage.setItem(REF, code.trim().toUpperCase());
    sessionStorage.setItem(KEY, 'referral');
  } catch {
    // storage blocked: the friend can still type the code
  }
}

export function getReferral(): string {
  try {
    return sessionStorage.getItem(REF) ?? '';
  } catch {
    return '';
  }
}
