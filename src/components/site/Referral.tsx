import { Link } from 'react-router-dom';
import { CircleCheck, Copy, Gift, Link2, Sparkles } from 'lucide-react';
import type { Lead } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { cn, copyText, formatINR, plural } from '@/lib/utils';
import { describeProgram, referralLink, shareText, statsFor } from '@/lib/referrals';
import { Button, ButtonA } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';

/** The customer's referral code, share buttons, credit and progress, on their private page. */
export function ReferralCard({ lead, className }: { lead: Lead; className?: string }) {
  const s = useDB((st) => st.settings);
  const referrals = useDB((st) => st.referrals);
  const p = s.referral;
  if (!p.enabled) return null;
  const st = statsFor(referrals, lead.phone, p);
  const link = referralLink(s, lead.referralCode);
  const copy = async (text: string, what: string) => toast({ title: (await copyText(text)) ? `${what} copied` : 'Copy it by hand', description: text });

  return (
    <section className={cn('card p-5 sm:p-7', className)}>
      <h2 className="flex items-center gap-3 text-[18px] font-semibold tracking-[-0.02em] text-ink-950">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-flame-50 text-flame-700 ring-1 ring-flame-200"><Gift className="h-5 w-5" strokeWidth={1.8} /></span>
        Refer a friend
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-600">{describeProgram(p)}</p>

      {st.available > 0 && (
        <div className="mt-4 rounded-2xl bg-emerald-50 p-4 ring-1 ring-inset ring-emerald-200">
          <p className="flex items-center gap-2 text-[16px] font-semibold text-emerald-900"><Sparkles className="h-4 w-4" />{formatINR(st.available)} credit ready</p>
          <p className="mt-1 text-[14px] text-emerald-800">It comes off your next quotation by itself.</p>
        </div>
      )}

      <button type="button" onClick={() => copy(lead.referralCode, 'Code')} className="mt-4 flex h-14 w-full items-center justify-between rounded-2xl border border-dashed border-flame-400 bg-flame-50 px-4 text-ink-950 transition hover:bg-flame-100" aria-label={`Copy your code ${lead.referralCode}`}>
        <span className="font-mono text-[19px] font-semibold tracking-widest">{lead.referralCode}</span>
        <Copy className="h-[18px] w-[18px] text-flame-700" />
      </button>
      <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-2.5">
        <ButtonA full variant="whatsapp" size="lg" href={`https://wa.me/?text=${encodeURIComponent(shareText(s, lead.referralCode))}`} icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>Share it</ButtonA>
        <Button variant="outline" size="lg" onClick={() => copy(link, 'Link')} icon={<Link2 className="h-[18px] w-[18px]" />} aria-label="Copy your share link">Link</Button>
      </div>

      {st.friends > 0 && (
        <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
          {[
            [String(st.friends), st.friends === 1 ? 'friend' : 'friends'],
            [String(st.done), 'work done'],
            [formatINR(st.available + st.used), 'earned'],
          ].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-mist-100 px-2 py-3">
              <dd className="text-[18px] font-semibold tabular-nums text-ink-950">{v}</dd>
              <dt className="mt-0.5 text-[13px] text-ink-500">{l}</dt>
            </div>
          ))}
        </dl>
      )}

      {(st.unlocked.length > 0 || st.next) && (
        <ul className="mt-5 space-y-2.5 text-[15px] leading-snug">
          {st.unlocked.map((m) => (
            <li key={m.count} className="flex gap-2 text-emerald-900"><CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />Unlocked: {m.perk}. We’ll arrange it with you.</li>
          ))}
          {st.next && (
            <li className="rounded-2xl bg-mist-50 p-4 text-ink-700 ring-1 ring-ink-900/[0.06]">
              <span className="font-semibold text-ink-950">{plural(st.next.left, 'more friend')}</span> for: {st.next.perk}
              <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-ink-100"><span className="block h-full rounded-full bg-flame-500" style={{ width: `${Math.round(((st.next.count - st.next.left) / st.next.count) * 100)}%` }} /></span>
            </li>
          )}
        </ul>
      )}
      <Link to="/refer" className="mt-2 inline-flex h-11 items-center text-[15px] font-medium text-ink-700 underline decoration-ink-200 underline-offset-4 hover:text-ink-950">How referrals work</Link>
    </section>
  );
}
