// Checks that every WhatsApp message fits Meta's rules for templates, and says what it should.
import { describe, expect, it } from 'vitest';
import {
  WA_TEMPLATES, dailySummaryNotice, enquiryNotices, jobCardMessage, jobCardNotices, paymentReminderMessage, quotationMessage, route, testNotice, toCustomer, visitNotices,
} from '@/lib/messages';
import { useDB } from '@/store/db';

const templates = Object.values(WA_TEMPLATES);
const blanks = (body: string) => [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));

describe('WhatsApp templates', () => {
  it('follow Meta’s rules', () => {
    for (const t of templates) {
      expect(t.name).toMatch(/^[a-z0-9_]+$/);
      expect(t.body.length).toBeLessThanOrEqual(1024);
      // Numbered 1, 2, 3… in order, with one example for each.
      expect(blanks(t.body)).toEqual(t.example.map((_, i) => i + 1));
      // No blank at the very start or end, not even with a full stop after it.
      expect(t.body).toMatch(/^[A-Za-z]/);
      expect(t.body).not.toMatch(/\}\}\W*$/);
      // No two blanks next to each other, and clearly more words than blanks.
      expect(t.body).not.toMatch(/\}\}\s*\{\{/);
      expect(t.body.replace(/\{\{\d+\}\}/g, ' ').match(/[A-Za-z’]+/g)!.length).toBeGreaterThan(blanks(t.body).length * 3);
      for (const e of t.example) expect(e).not.toMatch(/[\n\t]| {4}/);
    }
    expect(new Set(templates.map((t) => t.name)).size).toBe(templates.length);
  });
});

describe('messages', () => {
  const db = useDB.getState();
  const lead = db.leads.find((l) => l.estimate)!;
  const quote = db.quotes[0];

  it('fill every blank, with no line breaks inside, and stay within WhatsApp’s length', () => {
    const messy = { ...lead, message: `Line one\n\nline two\t${'very long '.repeat(300)}` };
    const all = [
      ...enquiryNotices(messy, db.settings, 'Better option'), ...visitNotices(messy, { date: '2027-01-02', slot: '10:00 AM', status: 'booked' }, db.settings),
      dailySummaryNotice({ newEnquiries: 0, urgent: 0, visitsToday: [], jobsToday: [], followUps: 0, amcDue: 0, openTickets: 0, dueAmount: 0 }, db.settings), testNotice('whatsapp', db.settings),
      ...[quotationMessage(quote, db.settings), jobCardMessage(db.jobs[0], db.settings), paymentReminderMessage(db.invoices[0], db.settings, 'abc')].map((m) => ({ ...m, channel: 'whatsapp' as const })),
    ].filter((n) => n.channel === 'whatsapp');
    expect(all.length).toBeGreaterThan(6);
    for (const n of all) {
      const t = templates.find((x) => x.name === n.template!.name)!;
      expect(n.template!.params).toHaveLength(blanks(t.body).length);
      for (const p of n.template!.params) expect(p).toMatch(/^[^\n\t]+$/);
      expect(n.body).not.toContain('{{');
      expect(n.body.length).toBeLessThanOrEqual(1024);
    }
  });

  it('go to the customer by email only when they gave an address', () => {
    const channels = (email?: string) => enquiryNotices({ ...lead, email }, db.settings).filter((n) => n.audience === 'customer').map((n) => n.channel);
    expect(channels()).toEqual(['whatsapp']);
    expect(channels('asha@example.com')).toEqual(['whatsapp', 'email']);
  });

  it('tell the owner about an enquiry on every channel, and let him reply to the customer by email', () => {
    const owner = enquiryNotices({ ...lead, email: 'asha@example.com' }, db.settings).filter((n) => n.audience === 'owner');
    expect(owner.map((n) => n.channel)).toEqual(['push', 'whatsapp', 'email']);
    expect(owner.find((n) => n.channel === 'email')?.replyTo).toBe('asha@example.com');
  });
});

describe('email while WhatsApp is not connected', () => {
  const db = useDB.getState();
  const lead = { ...db.leads.find((l) => l.estimate)!, email: undefined };
  const visit = { date: '2027-01-02', slot: '10:00 AM', status: 'booked' as const };
  const emailOnly = { whatsapp: false, email: true };
  const nobody = () => undefined;
  const how = (list: ReturnType<typeof route>) => list.map((n) => `${n.audience} ${n.channel} ${n.to}`);
  const me = db.settings.alertEmail;

  it('brings every alert to the owner once', () => {
    expect(how(route(enquiryNotices(lead, db.settings), emailOnly, nobody)).filter((x) => x.startsWith('owner'))).toEqual(['owner push Admin app', `owner email ${me}`]);
    expect(how(route(visitNotices(lead, visit, db.settings), emailOnly, nobody)).filter((x) => x.startsWith('owner'))).toEqual(['owner push Admin app', `owner email ${me}`]);
    const plan = route([dailySummaryNotice({ newEnquiries: 0, urgent: 0, visitsToday: [], jobsToday: [], followUps: 0, amcDue: 0, openTickets: 0, dueAmount: 0 }, db.settings)], emailOnly, nobody);
    expect(how(plan)).toEqual([`owner email ${me}`]);
    expect(plan[0].title).toMatch(/^Your plan for/);
    expect(plan[0].template).toBeUndefined();
  });

  it('reaches customers who gave an address, now or another time, and leaves the others for the owner', () => {
    const customer = (list: ReturnType<typeof route>) => how(list).filter((x) => x.startsWith('customer'));
    expect(customer(route(visitNotices({ ...lead, email: 'asha@example.com' }, visit, db.settings), emailOnly, nobody))).toEqual(['customer email asha@example.com']);
    expect(customer(route(visitNotices(lead, visit, db.settings), emailOnly, (p) => (p === lead.phone ? 'old@example.com' : undefined)))).toEqual(['customer email old@example.com']);
    expect(customer(route(visitNotices(lead, visit, db.settings), emailOnly, nobody))).toEqual([`customer whatsapp ${lead.phone}`]);
  });

  it('keeps two customers in one batch apart', () => {
    const friend = toCustomer(quotationMessage(db.quotes[0], db.settings), { phone: '9000000001' }, 'To the customer who referred');
    const list = route([...enquiryNotices({ ...lead, email: 'asha@example.com' }, db.settings), ...friend], emailOnly, (p) => (p === '9000000001' ? 'friend@example.com' : undefined));
    expect(how(list).filter((x) => x.startsWith('customer'))).toEqual(['customer email asha@example.com', 'customer email friend@example.com']);
  });

  it('sends the job card to the technician’s address', () => {
    const card = route(jobCardNotices(db.jobs[0], { phone: '9000000002', email: 'ravi@example.com' }, db.settings), emailOnly, nobody);
    expect(how(card)).toEqual(['technician email ravi@example.com']);
    expect(card[0].title).toContain(db.jobs[0].number);
    // A technician without an address is not mistaken for a customer with the same number.
    expect(how(route(jobCardNotices(db.jobs[0], { phone: '9000000002' }, db.settings), emailOnly, () => 'someone@example.com'))).toEqual(['technician whatsapp 9000000002']);
  });

  it('is the backup once WhatsApp works, never a second copy', () => {
    const live = { whatsapp: true, email: true };
    const known = route(enquiryNotices({ ...lead, email: 'asha@example.com' }, db.settings), live, nobody);
    expect(known.map((n) => `${n.audience} ${n.channel}`)).toEqual(['owner push', 'owner whatsapp', 'owner email', 'customer whatsapp', 'customer email']);
    expect(known.every((n) => !n.email)).toBe(true);
    const visited = route(visitNotices(lead, visit, db.settings), live, () => 'old@example.com');
    expect(visited.filter((n) => n.channel === 'whatsapp').map((n) => n.email?.to)).toEqual([me, 'old@example.com']);
  });

  it('changes nothing while neither is connected, and never replaces a WhatsApp test', () => {
    const none = { whatsapp: false, email: false };
    expect(route(visitNotices(lead, visit, db.settings), none, nobody).map((n) => n.channel)).toEqual(['push', 'whatsapp', 'whatsapp']);
    expect(route([testNotice('whatsapp', db.settings)], emailOnly, nobody)[0].channel).toBe('whatsapp');
  });
});
