import { useState } from 'react';
import { BellRing, CalendarCheck, Plus, RefreshCw } from 'lucide-react';
import type { AmcContract, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, howSent, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addMonths, dayKey, formatDate, formatINR, isEmail, normalizePhone } from '@/lib/utils';
import { daysUntil } from '@/lib/insights';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Drawer } from '@/components/ui/Overlay';
import { Field, Input, Select } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { DataTable, NumberInput, PageHeader, StatCard, Stats } from '../ui';
import { sendOrOpen, told } from '../send';

// Quiet buttons in the table; on phones they need an outline to look like buttons.
const PHONE_OUTLINE = 'max-sm:ring-1 max-sm:ring-inset max-sm:ring-ink-900/15';

function status(a: AmcContract) {
  const d = daysUntil(a.end);
  if (d < 0) return { label: 'Expired', tone: 'red' as const };
  if (d <= 30) return { label: `Ends in ${d} days`, tone: 'amber' as const };
  return { label: 'Active', tone: 'green' as const };
}

export default function Amc() {
  useTitle('AMC');
  const state = useDB();
  const features = useFeatures();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', email: '', area: '', address: '', service: 'cctv' as ServiceId, plan: 'CCTV Care', visits: 2, amount: 2500 });
  const active = state.amc.filter((a) => daysUntil(a.end) >= 0);
  const value = active.reduce((sum, a) => sum + a.amount, 0);
  const due = state.amc.filter((a) => daysUntil(a.end) <= 30 && daysUntil(a.end) >= -60);

  const create = () => {
    const phone = normalizePhone(f.phone);
    if (!f.name.trim() || !phone || !f.area) return toast({ tone: 'warning', title: 'Name, mobile and area are needed' });
    if (f.email.trim() && !isEmail(f.email)) return toast({ tone: 'warning', title: 'Check the email address' });
    const today = dayKey();
    state.createAmc({ customer: { name: f.name.trim(), phone, email: f.email.trim() || undefined, area: f.area, address: f.address }, service: f.service, plan: f.plan, start: today, end: dayKey(addMonths(today, 12)), visitsPerYear: f.visits, visitsDone: 0, nextVisit: dayKey(addMonths(today, Math.round(12 / f.visits))), amount: f.amount });
    setOpen(false);
    toast({ title: 'AMC contract added' });
  };

  return (
    <>
      <PageHeader title="AMC" hint={`Yearly maintenance: contracts, scheduled visits and renewals.${howSent(features) ? ` Reminders go to the customer ${howSent(features)}.` : ''}`} actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>New contract</Button>} />
      <Stats>
        <StatCard label="Active contracts" value={active.length} />
        <StatCard label="Yearly income" value={formatINR(value)} sub="From active contracts" />
        <StatCard label="Renewals due" value={due.length} sub="Ending within 30 days or recently expired" />
      </Stats>
      <DataTable
        rows={[...state.amc].sort((a, b) => a.end.localeCompare(b.end))}
        rowKey={(a) => a.id}
        empty="No AMC contracts yet."
        columns={[
          { key: 'c', header: 'Customer', cell: (a) => <div><p className="font-semibold">{a.customer.name}</p><p className="text-[13px] text-ink-500">{a.number} · {a.customer.area}</p></div> },
          { key: 'p', header: 'Plan', cell: (a) => <div><p>{a.plan}</p><p className="text-[13px] text-ink-500">{formatINR(a.amount)} a year</p></div> },
          { key: 'per', header: 'Period', phone: 'hide', cell: (a) => <span className="whitespace-nowrap text-ink-600">{formatDate(a.start)} – {formatDate(a.end)}</span> },
          { key: 'v', header: 'Visits', cell: (a) => <span className="tabular-nums">{a.visitsDone}/{a.visitsPerYear}</span> },
          { key: 'n', header: 'Next visit', cell: (a) => <span className="whitespace-nowrap">{formatDate(a.nextVisit)}</span> },
          { key: 's', header: 'Status', cell: (a) => { const st = status(a); return <Badge tone={st.tone} dot>{st.label}</Badge>; } },
          {
            key: 'x', header: '', align: 'right',
            cell: (a) => (
              <div className="flex gap-2 sm:justify-end sm:gap-1">
                <Button size="sm" variant="ghost" className={PHONE_OUTLINE} icon={<CalendarCheck className="h-3.5 w-3.5 max-sm:hidden" />} onClick={() => { state.logAmcVisit(a.id); toast({ title: 'Visit logged', description: 'Next visit date moved forward.' }); }}>Visit done</Button>
                <Button size="sm" variant="ghost" className={PHONE_OUTLINE} icon={<BellRing className="h-3.5 w-3.5 max-sm:hidden" />} onClick={() => sendOrOpen(state.remindAmc(a.id), `Reminder to ${a.customer.name}`, a.customer.phone)}>Remind</Button>
                <Button size="sm" variant="soft" icon={<RefreshCw className="h-3.5 w-3.5 max-sm:hidden" />} onClick={() => toast({ title: `${a.number} renewed for a year`, ...told(state.renewAmc(a.id), a.customer.name) })}>Renew</Button>
              </div>
            ),
          },
        ]}
      />
      <Drawer open={open} onClose={() => setOpen(false)} title="New AMC contract" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={create}>Add contract</Button></>}>
        <div className="grid gap-4">
          <Field label="Customer name" htmlFor="amc-n"><Input id="amc-n" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Mobile" htmlFor="amc-p"><Input id="amc-p" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Email" htmlFor="amc-e" optional hint={emailFirst(features) ? 'Reminders go here until WhatsApp is connected.' : undefined}><Input id="amc-e" type="email" autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Area" htmlFor="amc-a"><AreaPicker id="amc-a" areas={state.areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} /></Field>
          <Field label="Address" htmlFor="amc-ad" optional><Input id="amc-ad" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Service" htmlFor="amc-s"><Select id="amc-s" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })} options={[{ value: 'cctv', label: 'CCTV' }, { value: 'electrical', label: 'Electrical' }, { value: 'security', label: 'Security' }]} /></Field>
          <Field label="Plan name" htmlFor="amc-pl"><Input id="amc-pl" value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Visits a year" htmlFor="amc-v"><NumberInput id="amc-v" value={f.visits} onChange={(v) => setF({ ...f, visits: Math.max(1, Math.round(v)) })} /></Field>
            <Field label="Amount a year" htmlFor="amc-am"><NumberInput id="amc-am" prefix="₹" value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
          </div>
        </div>
      </Drawer>
    </>
  );
}
