// Messages from the admin panel. The server sends them: on WhatsApp once it is connected, by email
// until then. When neither is possible, the owner's own WhatsApp opens with the text typed in and he
// presses send.
import type { Notice } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, useFeatures, type Features } from '@/store/features';
import { toast, type Toast } from '@/store/ui';
import { PREVIEW } from '@/lib/config';
import { waLink } from '@/lib/utils';

export type SendsBy = 'whatsapp' | 'email' | 'hand';

/** How a message to someone with this email address goes out. */
export const sendsBy = (f: Features, address?: string): SendsBy => (f.whatsapp ? 'whatsapp' : emailFirst(f) && address ? 'email' : 'hand');

export function openInWhatsApp(n: Notice): void {
  window.open(waLink(n.to, n.body), '_blank', 'noopener');
  useDB.getState().markSentByHand(n.id);
}

/** After pressing a send button. `what` names the message, e.g. "QT-2027-0004"; `phone` offers WhatsApp on top of an email. */
export function sendOrOpen(n: Notice | undefined, what: string, phone?: string): void {
  if (!n) return toast({ tone: 'warning', title: 'There is no mobile number or email address to send it to' });
  if (n.channel === 'email') {
    return toast({ title: `${what} is on its way by email`, description: `To ${n.to}`, action: phone ? { label: 'Send it on WhatsApp too', href: waLink(phone, n.body) } : undefined });
  }
  if (!PREVIEW && useFeatures.getState().whatsapp) return toast({ title: `${what} is on its way`, description: 'Alerts shows when it was delivered.' });
  openInWhatsApp(n);
  toast({ title: `${what}: press send in WhatsApp`, description: 'The message is typed in for you.' });
}

/** For actions that also tell the customer: how they hear about it, or a way to tell them by hand. */
export function told(n: Notice | undefined, name: string): Pick<Toast, 'description' | 'action'> {
  if (!n) return {};
  const who = name.trim().split(/\s+/)[0];
  if (n.channel === 'email') return { description: `${who} gets an email at ${n.to}.` };
  if (useFeatures.getState().whatsapp) return { description: `${who} gets a WhatsApp message.` };
  return { description: `${who} has not been told yet.`, action: { label: 'Tell them on WhatsApp', href: waLink(n.to, n.body), onClick: () => useDB.getState().markSentByHand(n.id) } };
}
