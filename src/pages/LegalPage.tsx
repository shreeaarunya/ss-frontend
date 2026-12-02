import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { PageHero } from '@/components/site/SiteBits';

export default function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const s = useDB((st) => st.settings);
  useTitle(kind === 'privacy' ? 'Privacy policy' : 'Terms of service');
  return (
    <>
      <PageHero eyebrow={kind === 'privacy' ? 'Privacy' : 'Terms'} title={kind === 'privacy' ? 'Privacy policy' : 'Terms of service'} text="Draft for review before launch. Last updated December 2026." />
      <section className="container-x max-w-3xl py-14">
        <div className="prose-plain">
          {kind === 'privacy' ? (
            <>
              <p>{s.businessName} (“we”) respects your privacy. This policy explains what we collect when you use this website and how we use it.</p>
              <h3>What we collect</h3>
              <ul>
                <li>Your name, mobile number, email address and area or address, when you request an estimate, send a message or raise a service request.</li>
                <li>Details of your property and requirements that you enter in the estimator.</li>
                <li>Photos or files you choose to upload with a request.</li>
                <li>Basic information about how you reached the website, such as a referral code or the site that linked to us.</li>
              </ul>
              <h3>How we use it</h3>
              <ul>
                <li>To prepare your estimate and quotation, contact you about it, and arrange a site visit.</li>
                <li>To carry out the work, issue invoices, and provide warranty, maintenance and support.</li>
                <li>To send you messages about your enquiry or job on WhatsApp, phone or email. We do not send promotions without your permission.</li>
              </ul>
              <h3>Sharing</h3>
              <p>We never sell your information. We share it only with services that help us run the business, such as messaging, email, hosting and payment providers, and only as needed for those purposes.</p>
              <h3>Your private links</h3>
              <p>Estimate and quotation links are private and hard to guess. Anyone you share a link with can see its contents, so share it only with people you trust.</p>
              <h3>How long we keep it</h3>
              <p>We keep enquiry and job records for as long as needed for warranty, tax and legal purposes, then delete them.</p>
              <h3>Your choices</h3>
              <p>You can ask us to show, correct or delete your information at any time by writing to {s.email} or calling {s.phone}.</p>
            </>
          ) : (
            <>
              <p>These terms apply to estimates, quotations and work by {s.businessName}.</p>
              <h3>Estimates and quotations</h3>
              <p>Online estimates are based on our current rates and the details you provide. The final quotation is confirmed after a site visit and is valid for the number of days stated on it.</p>
              <h3>Site visits</h3>
              <p>We confirm every visit before travelling. If a visit carries a charge for your area, we tell you when we confirm the slot.</p>
              <h3>Payments</h3>
              <p>An advance, as stated on the quotation, confirms the job. The balance is due on completion unless agreed otherwise in writing. We accept UPI, bank transfer and cash.</p>
              <h3>Warranty</h3>
              <p>Equipment carries the manufacturer’s warranty, recorded on your handover certificate. Our workmanship is covered as stated on your quotation. Warranty does not cover damage from misuse, lightning, water ingress or work by others.</p>
              <h3>Changes and extra work</h3>
              <p>Extra cable, points or devices beyond the quotation are charged at the rates shown on it, after your approval.</p>
              <h3>Cancellations</h3>
              <p>You can cancel before work starts. Materials bought specifically for your job may be charged at cost.</p>
              <h3>Contact</h3>
              <p>Questions about these terms: {s.email} or {s.phone}.</p>
            </>
          )}
        </div>
      </section>
    </>
  );
}
