// What can really be sent right now. Pages only promise a message that can go out, and email does
// WhatsApp's work until WhatsApp is connected (see `route` in lib/messages.ts).
import { create } from 'zustand';
import { PREVIEW } from '@/lib/config';

export interface Features {
  whatsapp: boolean;
  email: boolean;
  uploads: boolean;
}

// The preview shows the site as it is with everything connected.
export const useFeatures = create<Features>(() => ({ whatsapp: PREVIEW, email: PREVIEW, uploads: PREVIEW }));

/** Messages go by email for now, so forms ask for an email address up front. */
export const emailFirst = (f: Features) => f.email && !f.whatsapp;

/** How messages reach people, for sentences such as "We keep you posted on WhatsApp". Empty when nothing is connected. */
export const howSent = (f: Features) => (f.whatsapp ? 'on WhatsApp' : f.email ? 'by email' : '');
