import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useDB } from '@/store/db';
import { PageHero } from '@/components/site/SiteBits';

/** Change this whenever the text below changes. */
const UPDATED = '1 January 2027';

interface Part {
  title: string;
  body: ReactNode;
}

/** The privacy policy and the terms of service, by address. */
export default function LegalPage() {
  const s = useDB((st) => st.settings);
  const privacy = useLocation().pathname.startsWith('/privacy');
  const contact = <><a className="link" href={`mailto:${s.email}`}>{s.email}</a> or <a className="link whitespace-nowrap" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></>;

  const parts: Part[] = privacy
    ? [
        {
          title: 'What we collect',
          body: (
            <ul>
              <li>Your name, mobile number, email address and area or address, when you ask for an estimate, send a message or raise a service request.</li>
              <li>What you tell us about your property and the work you need.</li>
              <li>Photos you choose to add to a service request.</li>
              <li>How you reached the website, such as a referral code or the site that linked to us.</li>
            </ul>
          ),
        },
        {
          title: 'How we use it',
          body: (
            <ul>
              <li>To prepare your estimate and quotation, contact you about it and arrange a site visit.</li>
              <li>To do the work, issue invoices, and provide warranty, maintenance and support.</li>
              <li>To send you messages about your enquiry or job on WhatsApp, by phone or by email. We do not send promotions without your permission, and you can ask us to stop at any time.</li>
            </ul>
          ),
        },
        { title: 'Who sees it', body: <p>We never sell your information. We share it only with the services that help us run the business, such as website hosting, WhatsApp, email and photo storage, and only as far as they need it. Some of them keep data outside India.</p> },
        { title: 'Your private links', body: <p>Links to estimates and quotations are private and hard to guess. Anyone you share a link with can see what is on it, so share it only with people you trust.</p> },
        { title: 'In your browser', body: <p>We do not use advertising cookies. The website remembers a few things in your browser, such as an offer code, so you do not have to enter them again.</p> },
        { title: 'How long we keep it', body: <p>We keep enquiry and job records for as long as we need them for warranty, tax and legal reasons, and then delete them.</p> },
        { title: 'Your choices', body: <p>You can ask us to show, correct or delete your information, withdraw your permission, or raise a complaint about how we handled it. Write to {contact}. {s.ownerName} answers these requests.</p> },
      ]
    : [
        { title: 'Estimates and quotations', body: <p>Online estimates are based on our current rates and the details you give us. We confirm the final quotation after a site visit. It is valid for the number of days written on it.</p> },
        { title: 'Site visits', body: <p>We confirm every visit before travelling. If a visit is charged for your area, we tell you when we confirm the slot.</p> },
        { title: 'Payments', body: <p>The advance written on the quotation confirms the job. The balance is due when the work is finished, unless we agree something else in writing. We accept UPI, bank transfer, cheque and cash.</p> },
        { title: 'Warranty', body: <p>Equipment carries the manufacturer’s warranty, recorded on your handover certificate. Our own work is covered as written on your quotation. Warranty does not cover damage from misuse, power fluctuations, lightning, water or work by others.</p> },
        { title: 'Changes and extra work', body: <p>Extra cable, points or devices beyond the quotation are charged at the rates shown on it, after you approve them. The final bill follows the material actually used.</p> },
        { title: 'Cancellations', body: <p>You can cancel before work starts. Material we already bought for your job may be charged at cost.</p> },
        { title: 'Offers and referrals', body: <p>One offer code can be used per job. Referral credit comes off your next quotation and cannot be exchanged for cash.</p> },
        { title: 'Contact', body: <p>Questions about these terms: {contact}. Our work is governed by the laws of India, and disputes go to the courts in Goa.</p> },
      ];

  return (
    <>
      <PageHero eyebrow={`Last updated ${UPDATED}`} title={privacy ? <>Your privacy, <em className="accent">in plain words.</em></> : <>Our terms, <em className="accent">in plain words.</em></>} text={privacy ? `What ${s.businessName} collects when you use this website, and what we do with it.` : `These apply to estimates, quotations and work by ${s.businessName}.`} />
      <section className="container-x pb-16 sm:pb-24">
        <div className="card max-w-3xl divide-y divide-ink-900/[0.07] px-5 sm:px-9">
          {parts.map((p) => (
            <section key={p.title} className="prose-plain py-6 sm:py-8">
              <h2>{p.title}</h2>
              {p.body}
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
