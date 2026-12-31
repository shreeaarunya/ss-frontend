import { useState } from 'react';
import { Send, UserCheck } from 'lucide-react';
import type { Ticket, TicketStatus } from '@/types';
import { emailOf, useDB } from '@/store/db';
import { howSent, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { formatDateTime, formatPhone, timeAgo } from '@/lib/utils';
import { SERVICE_SHORT } from '@/lib/pricing/defaults';
import { Tabs } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Overlay';
import { Select, Textarea } from '@/components/ui/Field';
import { ContactIcons, DataTable, EmailRow, PageHeader, StatusBadge, TICKET_STATUS } from '../ui';
import { sendOrOpen, told } from '../send';

export default function Support() {
  useTitle('Service requests');
  const state = useDB();
  const features = useFeatures();
  const [tab, setTab] = useState<'active' | TicketStatus | 'all'>('active');
  const [openId, setOpenId] = useState<string | null>(null);
  const [update, setUpdate] = useState('');
  const t: Ticket | undefined = state.tickets.find((x) => x.id === openId);
  const rows = state.tickets.filter((x) => (tab === 'all' ? true : tab === 'active' ? x.status !== 'resolved' : x.status === tab));
  const techs = state.settings.team;

  return (
    <>
      <PageHeader title="Service requests" hint={`Raised by customers from the website.${howSent(features) ? ` Every update reaches them ${howSent(features)}.` : ''}`} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'active', label: 'Open', count: state.tickets.filter((x) => x.status !== 'resolved').length }, { value: 'resolved', label: 'Resolved', count: state.tickets.filter((x) => x.status === 'resolved').length }, { value: 'all', label: 'All', count: state.tickets.length }]} />
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(x) => x.id}
        onRowClick={(x) => { setOpenId(x.id); setUpdate(''); }}
        empty="No requests here."
        columns={[
          { key: 'n', header: 'Request', cell: (x) => <div><p className="font-semibold">{x.number} · {x.category}</p><p className="text-[13px] text-ink-500 max-sm:line-clamp-2 sm:max-w-[300px] sm:truncate">{x.description}</p></div> },
          { key: 'c', header: 'Customer', cell: (x) => <div><p className="font-medium">{x.customer.name}</p><p className="text-[13px] text-ink-500">{formatPhone(x.customer.phone)} · {x.customer.area}</p></div> },
          { key: 's', header: 'System', phone: 'hide', cell: (x) => SERVICE_SHORT[x.service] },
          { key: 't', header: 'Technician', phone: 'note', cell: (x) => x.technician ?? <span className="text-ink-500">Not assigned</span> },
          { key: 'st', header: 'Status', cell: (x) => <StatusBadge map={TICKET_STATUS} value={x.status} /> },
          { key: 'w', header: 'Raised', phone: 'note', cell: (x) => <span className="whitespace-nowrap text-ink-500">{timeAgo(x.createdAt)}</span> },
          { key: 'x', header: '', align: 'right', cell: (x) => <ContactIcons phone={x.customer.phone} /> },
        ]}
      />
      <Drawer open={!!t} onClose={() => setOpenId(null)} title={t ? `${t.number} · ${t.category}` : ''} description={t ? `${t.customer.name} · ${t.customer.area} · raised ${formatDateTime(t.createdAt)}` : ''} size="lg">
        {t && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <StatusBadge map={TICKET_STATUS} value={t.status} />
              {t.reference && <span className="text-[15px] sm:text-sm text-ink-500">Ref {t.reference}</span>}
            </div>
            <p className="rounded-xl bg-mist-50 p-4 text-[15px] leading-relaxed">{t.description}</p>
            {t.photo && <img src={t.photo} alt="Photo from the customer" className="max-h-72 rounded-2xl border border-ink-900/[0.1]" />}
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <p className="mb-1.5 text-[15px] sm:text-sm font-medium">Technician</p>
                <Select value={t.technician ?? ''} onChange={(e) => { const name = e.target.value; const sent = state.addTicketUpdate(t.id, `Assigned to ${name}. We will call you to fix a time.`, 'assigned'); state.updateTicket(t.id, { technician: name }); toast({ title: `Assigned to ${name}`, ...told(sent, t.customer.name) }); }} options={[{ value: '', label: 'Choose a technician' }, ...techs.map((m) => ({ value: m.name, label: `${m.name} (${m.role})` }))]} />
              </div>
              <ContactIcons phone={t.customer.phone} />
            </div>
            {!features.whatsapp && <EmailRow key={t.id} value={emailOf(state, t.customer)} onSave={(email) => state.updateTicket(t.id, { customer: { ...t.customer, email } })} />}
            <div>
              <p className="mb-1.5 text-[15px] sm:text-sm font-medium">Send an update to the customer</p>
              <Textarea rows={3} value={update} onChange={(e) => setUpdate(e.target.value)} placeholder="e.g. Technician on the way, arriving by 11 AM" />
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="dark" disabled={!update.trim()} icon={<Send className="h-3.5 w-3.5" />} onClick={() => { sendOrOpen(state.addTicketUpdate(t.id, update.trim()), 'Your update', t.customer.phone); setUpdate(''); }}>Send update</Button>
                {t.status !== 'resolved' && <Button size="sm" variant="soft" icon={<UserCheck className="h-3.5 w-3.5" />} onClick={() => { const sent = state.addTicketUpdate(t.id, update.trim() || 'Your issue is resolved. Thank you for your patience.', 'resolved'); setUpdate(''); toast({ title: `${t.number} resolved`, ...told(sent, t.customer.name) }); }}>Mark resolved</Button>}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[15px] sm:text-sm font-semibold">History</p>
              <ol className="space-y-3 border-l border-ink-900/[0.1] pl-4">
                <li><p className="text-[15px] sm:text-sm">Request raised</p><p className="text-[13px] text-ink-500">{formatDateTime(t.createdAt)}</p></li>
                {t.updates.map((u) => <li key={u.id}><p className="text-[15px] sm:text-sm">{u.text}</p><p className="text-[13px] text-ink-500">{formatDateTime(u.at)}{u.by ? ` · ${u.by}` : ''}</p></li>)}
              </ol>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
