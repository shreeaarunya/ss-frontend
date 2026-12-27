import { Link } from 'react-router-dom';
import { CircleCheck, Copy, Gift, Link2, Sparkles } from 'lucide-react';
import type { Lead } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { copyText, formatINR, plural } from '@/lib/utils';
import { describeProgram, referralLink, shareText, statsFor } from '@/lib/referrals';
import { ButtonA } from '@/components/ui/Button';
import { Card } from '@/components/ui/Feedback';
import { WhatsAppIcon } from '@/components/brand/Brand';

/** The customer's referral code, share buttons, credit and progress, on their private page. */
export function ReferralCard({ lead }: { lead: Lead }) {
  const s = useDB((st) => st.settings);
  const referrals = useDB((st) => st.referrals);
  const p = s.referral;
  if (!p.enabled) return null;
  const st = statsFor(referrals, lead.phone, p);
  const link = referralLink(s, lead.referralCode);
  const copy = async (text: string, what: string) => toast({ title: (await copyText(text)) ? `${what} copied` : 'Copy failed', description: text });

  return (
    <Card className="overflow-hidden">
      <div className="bg-filament-x h-1" />
      <div className="p-6">
        <div className="flex items-center gap-2"><Gift className="h-5 w-5 text-flame-500" /><h3 className="font-semibold text-ink-950">Refer a friend</h3></div>
        <p className="mt-2 text-sm text-mist-600">{describeProgram(p)}</p>

        {st.available > 0 && (
          <div className="mt-4 rounded-xl bg-emerald-50 p-4 ring-1 ring-inset ring-emerald-200">
            <p className="flex items-center gap-2 font-semibold text-emerald-800"><Sparkles className="h-4 w-4" />{formatINR(st.available)} credit ready</p>
            <p className="mt-1 text-sm text-emerald-700">It comes off your next quotation automatically.</p>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-flame-300 bg-flame-50 px-4 py-3">
          <span className="font-mono text-lg font-bold tracking-widest text-flame-700">{lead.referralCode}</span>
          <button type="button" onClick={() => copy(lead.referralCode, 'Code')} className="rounded-lg p-2 text-flame-700 hover:bg-flame-100" aria-label="Copy code"><Copy className="h-4 w-4" /></button>
        </div>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <ButtonA full variant="whatsapp" href={`https://wa.me/?text=${encodeURIComponent(shareText(s, lead.referralCode))}`} icon={<WhatsAppIcon className="h-4 w-4" />}>Share on WhatsApp</ButtonA>
          <button type="button" onClick={() => copy(link, 'Link')} className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-ink-800 ring-1 ring-inset ring-black/[0.12] hover:bg-mist-100" aria-label="Copy your share link"><Link2 className="h-4 w-4" />Link</button>
        </div>

        {st.friends > 0 && (
          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            {[
              [String(st.friends), plural(st.friends, 'friend', 'friends')],
              [String(st.done), 'work done'],
              [formatINR(st.available + st.used), 'earned'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl bg-mist-100 px-2 py-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-mist-500">{l}</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-ink-950">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {(st.unlocked.length > 0 || st.next) && (
          <ul className="mt-5 space-y-2 text-sm">
            {st.unlocked.map((m) => (
              <li key={m.count} className="flex gap-2 text-emerald-800"><CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />Unlocked: {m.perk}. We’ll arrange it with you.</li>
            ))}
            {st.next && (
              <li className="rounded-xl bg-ink-50 p-3 text-ink-700">
                <span className="font-semibold text-ink-900">{plural(st.next.left, 'more friend')}</span> for: {st.next.perk}
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ink-100"><span className="block h-full rounded-full bg-flame-500" style={{ width: `${Math.round(((st.next.count - st.next.left) / st.next.count) * 100)}%` }} /></span>
              </li>
            )}
          </ul>
        )}
        <Link to="/refer" className="mt-4 inline-block text-sm font-medium text-ink-700 underline decoration-ink-200 underline-offset-4 hover:text-ink-950">How referrals work</Link>
      </div>
    </Card>
  );
}
