import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Gift, IndianRupee, Plus, Trash, Trophy, Users } from 'lucide-react';
import type { Referral, ReferralProgram, ReferralStatus } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { formatDate, formatINR, formatPhone, sum } from '@/lib/utils';
import { totalsOf } from '@/lib/quote';
import { describeProgram, expiresOn, isExpired, phoneKey, rewardFor } from '@/lib/referrals';
import { Button, buttonClass } from '@/components/ui/Button';
import { Badge, type BadgeTone } from '@/components/ui/Feedback';
import { Drawer } from '@/components/ui/Overlay';
import { Field, Input, Switch, Textarea } from '@/components/ui/Field';
import { Segmented, Tabs } from '@/components/ui/Controls';
import { DataTable, KV, NumberInput, PageHeader, Section, StatCard, Stats } from '../ui';
import { told } from '../send';

const STATUS: Record<ReferralStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Waiting for the job', tone: 'amber' },
  earned: { label: 'Credit ready', tone: 'green' },
  redeemed: { label: 'Credit used', tone: 'ink' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

type Tab = 'ledger' | 'customers' | 'programme';

export default function ReferralsAdmin() {
  useTitle('Referrals');
  const state = useDB();
  const p = state.settings.referral;
  const [tab, setTab] = useState<Tab>('ledger');
  const [open, setOpen] = useState<Referral | null>(null);

  const friendValue = (r: Referral) => {
    const q = state.quotes.find((x) => x.leadId === r.friend.leadId && x.status === 'accepted');
    return q ? totalsOf(q).total : 0;
  };
  const live = state.referrals.filter((r) => r.status !== 'cancelled');
  const done = live.filter((r) => r.status === 'earned' || r.status === 'redeemed');
  const unused = sum(state.referrals.filter((r) => r.status === 'earned' && !isExpired(r, p)).map((r) => r.reward));

  const customers = useMemo(() => {
    const by = new Map<string, { name: string; phone: string; code: string; leadId?: string; friends: number; done: number; available: number; used: number }>();
    for (const r of state.referrals) {
      if (r.status === 'cancelled') continue;
      const k = phoneKey(r.referrer.phone);
      const row = by.get(k) ?? { name: r.referrer.name, phone: r.referrer.phone, code: r.code, leadId: r.referrer.leadId, friends: 0, done: 0, available: 0, used: 0 };
      row.friends++;
      if (r.status === 'earned' || r.status === 'redeemed') row.done++;
      if (r.status === 'earned' && !isExpired(r, p)) row.available += r.reward;
      if (r.status === 'redeemed') row.used += r.reward;
      by.set(k, row);
    }
    return [...by.values()].sort((a, b) => b.done - a.done || b.friends - a.friends);
  }, [state.referrals, p]);

  return (
    <>
      <PageHeader
        title="Referrals"
        description={p.enabled ? describeProgram(p) : 'Referrals are switched off. Turn them on under Programme.'}
        actions={<a href="/refer" target="_blank" rel="noopener noreferrer" className={buttonClass('outline')}><ExternalLink className="h-4 w-4" />View on website</a>}
      />
      <Stats cols="lg:grid-cols-4">
        <StatCard label="Friends referred" value={live.length} icon={<Users className="h-4 w-4" />} sub={`${live.filter((r) => r.status === 'pending').length} waiting for their job`} />
        <StatCard label="Jobs from referrals" value={done.length} icon={<Trophy className="h-4 w-4" />} sub={`${formatINR(sum(done.map(friendValue)))} of work`} />
        <StatCard label="Credit given" value={formatINR(sum(done.map((r) => r.reward)))} icon={<Gift className="h-4 w-4" />} sub={`${formatINR(unused)} not used yet`} />
        <StatCard tone="flame" label="Welcome offers" value={formatINR(sum(live.map((r) => r.friendDiscount)))} icon={<IndianRupee className="h-4 w-4" />} sub="Saved by referred friends" />
      </Stats>

      <Tabs className="mt-6" value={tab} onChange={setTab} items={[
        { value: 'ledger', label: 'All referrals', count: state.referrals.length },
        { value: 'customers', label: 'Customers who refer', count: customers.length },
        { value: 'programme', label: 'Programme' },
      ]} />

      <div className="mt-4">
        {tab === 'ledger' && (
          <DataTable
            rows={[...state.referrals].sort((a, b) => b.createdAt.localeCompare(a.createdAt))}
            rowKey={(r) => r.id}
            onRowClick={(r) => setOpen(r)}
            empty="No referrals yet. Every customer gets a code and share link on their private page."
            columns={[
              { key: 'f', header: 'Friend', cell: (r) => <div><p className="font-medium text-ink-950">{r.friend.name}</p><p className="text-[13px] text-ink-500">{r.friend.area} · {formatDate(r.createdAt)}</p></div> },
              { key: 'r', header: 'Referred by', cell: (r) => <div><p className="text-ink-800"><span className="text-ink-500 sm:hidden">Referred by </span>{r.referrer.name}</p><p className="font-mono text-[13px] text-ink-500 max-sm:hidden">{r.code}</p></div> },
              { key: 's', header: 'Status', cell: (r) => <Badge tone={isExpired(r, p) ? 'red' : STATUS[r.status].tone} dot>{isExpired(r, p) ? 'Credit lapsed' : STATUS[r.status].label}</Badge> },
              { key: 'c', header: 'Credit', align: 'right', phone: 'meta', cell: (r) => <span className="tabular-nums">{r.reward ? formatINR(r.reward) : '—'}</span> },
              { key: 'u', header: 'Used on', phone: 'hide', cell: (r) => <span className="text-ink-600">{r.redeemedOn ?? (r.status === 'redeemed' ? r.note ?? 'Yes' : '')}</span> },
            ]}
          />
        )}
        {tab === 'customers' && (
          <DataTable
            rows={customers}
            rowKey={(c) => c.phone}
            empty="Customers who refer friends appear here."
            columns={[
              { key: 'n', header: 'Customer', cell: (c) => <div>{c.leadId ? <Link to={`/admin/enquiries/${c.leadId}`} className="font-medium text-ink-950 hover:underline">{c.name}</Link> : <p className="font-medium">{c.name}</p>}<p className="text-[13px] text-ink-500">{formatPhone(c.phone)}</p></div> },
              { key: 'c', header: 'Code', phone: 'aside', cell: (c) => <span className="font-mono font-semibold">{c.code}</span> },
              { key: 'f', header: 'Friends', align: 'right', phone: 'meta', cell: (c) => c.friends },
              { key: 'd', header: 'Jobs done', align: 'right', phone: 'meta', cell: (c) => c.done },
              { key: 'a', header: 'Credit to use', align: 'right', phone: 'meta', cell: (c) => <span className={c.available ? 'font-semibold text-emerald-700' : 'text-ink-500'}>{formatINR(c.available)}</span> },
              { key: 'u', header: 'Used', align: 'right', phone: 'hide', cell: (c) => formatINR(c.used) },
            ]}
          />
        )}
        {tab === 'programme' && <ProgrammeForm key={JSON.stringify(p)} initial={p} />}
      </div>

      <ReferralDrawer referral={open && state.referrals.find((r) => r.id === open.id)} onClose={() => setOpen(null)} friendValue={open ? friendValue(open) : 0} />
    </>
  );
}

function ReferralDrawer({ referral: r, onClose, friendValue }: { referral: Referral | null | undefined; onClose: () => void; friendValue: number }) {
  const state = useDB();
  const p = state.settings.referral;
  const [reward, setReward] = useState(0);
  const [note, setNote] = useState('');
  const [lastId, setLastId] = useState('');
  if (r && r.id !== lastId) {
    setLastId(r.id);
    setReward(r.reward || rewardFor({ ...p, minJobValue: 0 }, friendValue || state.leads.find((l) => l.id === r.friend.leadId)?.estimate?.total || 0));
    setNote(r.note ?? '');
  }
  const end = r ? expiresOn(r, p) : undefined;
  return (
    <Drawer open={!!r} onClose={onClose} title={r ? `${r.friend.name}, referred by ${r.referrer.name}` : ''} footer={r && <Button variant="ghost" onClick={onClose}>Close</Button>}>
      {r && (
        <div className="space-y-6">
          <div className="grid gap-x-6 sm:grid-cols-2">
            <KV label="Status"><Badge tone={STATUS[r.status].tone} dot>{STATUS[r.status].label}</Badge></KV>
            <KV label="Code">{r.code}</KV>
            <KV label="Friend"><Link to={`/admin/enquiries/${r.friend.leadId}`} className="underline">{r.friend.name}</Link> · {formatPhone(r.friend.phone)}</KV>
            <KV label="Referred by">{r.referrer.leadId ? <Link to={`/admin/enquiries/${r.referrer.leadId}`} className="underline">{r.referrer.name}</Link> : r.referrer.name} · {formatPhone(r.referrer.phone)}</KV>
            <KV label="Friend’s welcome offer">{r.friendDiscount ? formatINR(r.friendDiscount) : '—'}</KV>
            <KV label="Friend’s job">{friendValue ? formatINR(friendValue) : 'Not confirmed yet'}</KV>
            {r.earnedAt && <KV label="Credit earned">{formatDate(r.earnedAt)}{end ? ` · lasts till ${formatDate(end)}` : ''}</KV>}
            {r.redeemedAt && <KV label="Credit used">{formatDate(r.redeemedAt)}{r.redeemedOn ? ` on ${r.redeemedOn}` : ''}</KV>}
          </div>

          {(r.status === 'pending' || r.status === 'cancelled') && (
            <Section title="Give the credit now" description={r.status === 'pending' ? `This happens by itself when the friend’s job is ${p.earnOn === 'accepted' ? 'accepted' : 'completed'}. Do it by hand if the job was done another way.` : 'Restore this referral and give the credit.'}>
              <Field label="Credit" htmlFor="rf-amt"><NumberInput id="rf-amt" prefix="₹" value={reward} min={0} onChange={setReward} /></Field>
              <Button className="mt-3" size="sm" disabled={reward <= 0} onClick={() => toast({ title: 'Credit given', ...told(state.markReferralEarned(r.id, reward), r.referrer.name) })}>Give {formatINR(reward)} credit</Button>
            </Section>
          )}

          <Field label="Note" htmlFor="rf-note" optional>
            <Textarea id="rf-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="dark" disabled={note === (r.note ?? '')} onClick={() => { state.updateReferral(r.id, { note: note || undefined }); toast({ title: 'Note saved' }); }}>Save note</Button>
            {r.status === 'earned' && <Button size="sm" variant="ghost" onClick={() => { state.updateReferral(r.id, { status: 'redeemed', redeemedAt: new Date().toISOString(), note: note || 'Used by hand' }); toast({ title: 'Marked as used' }); }}>Mark credit as used</Button>}
            {r.status !== 'cancelled' && r.status !== 'redeemed' && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => { state.updateReferral(r.id, { status: 'cancelled', note: note || 'Cancelled by hand' }); toast({ title: 'Referral cancelled' }); }}>Cancel referral</Button>}
          </div>
        </div>
      )}
    </Drawer>
  );
}

function ProgrammeForm({ initial }: { initial: ReferralProgram }) {
  const updateSettings = useDB((s) => s.updateSettings);
  const [p, setP] = useState<ReferralProgram>(structuredClone(initial));
  const [terms, setTerms] = useState(initial.terms.join('\n'));
  const set = (patch: Partial<ReferralProgram>) => setP({ ...p, ...patch });
  const save = () => {
    updateSettings({ referral: { ...p, terms: terms.split('\n').map((t) => t.trim()).filter(Boolean), milestones: p.milestones.filter((m) => m.count > 0 && m.perk.trim()) } });
    toast({ title: 'Referral programme saved', description: 'The website shows the new rewards straight away.' });
  };
  const money = (label: string, id: string, v: ReferralProgram['friendOffer'], onChange: (v: ReferralProgram['friendOffer']) => void) => (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label={label} htmlFor={`${id}-t`}><Segmented ariaLabel={label} value={v.type} onChange={(type) => onChange({ ...v, type })} options={[{ value: 'flat', label: '₹ amount' }, { value: 'percent', label: '% of job' }]} /></Field>
      <Field label={v.type === 'flat' ? 'Amount' : 'Percent'} htmlFor={`${id}-v`}><NumberInput id={`${id}-v`} prefix={v.type === 'flat' ? '₹' : undefined} suffix={v.type === 'percent' ? '%' : undefined} value={v.value} min={0} onChange={(value) => onChange({ ...v, value })} /></Field>
      <Field label="Up to" htmlFor={`${id}-m`} hint="0: no limit"><NumberInput id={`${id}-m`} prefix="₹" value={v.max} min={0} onChange={(max) => onChange({ ...v, max })} /></Field>
    </div>
  );
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        <Section title="Programme">
          <Switch checked={p.enabled} onChange={(enabled) => set({ enabled })} label="Referrals are on" description="When off, codes stop working and the website hides the referral sections." />
        </Section>
        <Section title="The friend’s welcome offer" description="Taken off the friend’s first estimate when they use a code.">
          {money('Offer', 'fo', p.friendOffer, (friendOffer) => set({ friendOffer }))}
        </Section>
        <Section title="The customer’s reward" description="Credit for the customer who referred, taken off their next quotation.">
          {money('Reward', 'rw', p.reward, (reward) => set({ reward }))}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Field label="Earned when the friend’s job is" htmlFor="rw-on" className="sm:col-span-3"><Segmented ariaLabel="Earned when" value={p.earnOn} onChange={(earnOn) => set({ earnOn })} options={[{ value: 'completed', label: 'Completed' }, { value: 'accepted', label: 'Accepted' }]} /></Field>
            <Field label="Smallest job that counts" htmlFor="rw-min"><NumberInput id="rw-min" prefix="₹" value={p.minJobValue} min={0} onChange={(minJobValue) => set({ minJobValue })} /></Field>
            <Field label="Credit lasts" htmlFor="rw-exp" hint="0: never lapses"><NumberInput id="rw-exp" suffix="days" value={p.expiryDays} min={0} onChange={(expiryDays) => set({ expiryDays })} /></Field>
          </div>
        </Section>
      </div>
      <div className="space-y-6">
        <Section title="Extra perks" description="Unlocked by the number of friends whose work is done. You arrange these with the customer." actions={<Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ milestones: [...p.milestones, { count: (p.milestones.at(-1)?.count ?? 0) + 3, perk: '' }] })}>Add perk</Button>}>
          <div className="space-y-3">
            {p.milestones.map((m, i) => (
              <div key={i} className="grid grid-cols-[110px_1fr] items-end gap-2 max-sm:border-b max-sm:border-ink-900/[0.07] max-sm:pb-4 max-sm:last:border-0 max-sm:last:pb-0 sm:grid-cols-[110px_1fr_auto]">
                <Field label="Friends" htmlFor={`ms-c${i}`}><NumberInput id={`ms-c${i}`} value={m.count} min={1} onChange={(count) => set({ milestones: p.milestones.map((x, j) => (j === i ? { ...x, count } : x)) })} /></Field>
                <Field label="Perk" htmlFor={`ms-p${i}`} className="max-sm:order-last max-sm:col-span-2"><Input id={`ms-p${i}`} value={m.perk} onChange={(e) => set({ milestones: p.milestones.map((x, j) => (j === i ? { ...x, perk: e.target.value } : x)) })} /></Field>
                <button type="button" onClick={() => set({ milestones: p.milestones.filter((_, j) => j !== i) })} className="mb-0.5 grid h-11 w-10 place-items-center justify-self-end rounded-lg text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label="Remove perk"><Trash className="h-4 w-4" /></button>
              </div>
            ))}
            {!p.milestones.length && <p className="text-[15px] sm:text-sm text-ink-500">No extra perks. Add one to reward customers who refer often.</p>}
          </div>
        </Section>
        <Section title="Your terms" description="One per line. Shown on the referral page under the rules worked out from the values above.">
          <Textarea rows={5} value={terms} onChange={(e) => setTerms(e.target.value)} />
        </Section>
        <div className="flex justify-end"><Button onClick={save}>Save programme</Button></div>
      </div>
    </div>
  );
}
