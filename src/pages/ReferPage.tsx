import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowRight, CircleCheck, Gift, MessageCircle, Sparkles, Wrench } from 'lucide-react';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { waLink } from '@/lib/utils';
import { lookupReferral, type ReferralLookup } from '@/lib/actions';
import { describeProgram, offerText, rewardText, rulesFor } from '@/lib/referrals';
import { rememberReferral } from '@/lib/source';
import { ButtonA, ButtonLink } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { CtaBand, PageHero, Reveal } from '@/components/site/SiteBits';
import { PHOTOS } from '@/data/photos';

/** /refer explains the programme; /r/CODE is a friend's invite link. */
export default function ReferPage() {
  const { code } = useParams();
  const s = useDB((st) => st.settings);
  const p = s.referral;
  const [invite, setInvite] = useState<ReferralLookup | null>(null);
  useTitle(code ? 'You have been invited' : 'Refer a friend');

  useEffect(() => {
    if (!code) return;
    let live = true;
    lookupReferral(code)
      .then((r) => {
        if (!live) return;
        setInvite(r);
        if (r.valid) rememberReferral(code);
      })
      .catch(() => live && setInvite({ valid: false }));
    return () => { live = false; };
  }, [code]);

  const steps = [
    { icon: Gift, title: 'Share your code', text: 'Your code and link are on your private estimate page, the link we sent you on WhatsApp.' },
    { icon: Wrench, title: 'Your friend gets their work done', text: `They open your link or enter your code in the estimator and get ${offerText(p.friendOffer)} off their first job.` },
    { icon: Sparkles, title: 'You get credit', text: `Once their work is ${p.earnOn === 'accepted' ? 'confirmed' : 'done'}, ${rewardText(p)} comes off your next job with us. We send you a WhatsApp when it is ready.` },
  ];

  return (
    <>
      <PageHero eyebrow="Refer and earn" title={<>Share the trust. <em className="accent">You both save.</em></>} text={p.enabled ? describeProgram(p) : 'Our referral programme is paused right now. You can still get an instant estimate.'}>
        {code && invite && (
          <div className="mt-8 max-w-xl rounded-3xl bg-white p-6 shadow-lift ring-1 ring-black/[0.06] sm:p-8">
            {invite.valid ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-flame-700"><Gift className="h-4 w-4" />Invitation</p>
                <p className="mt-3 font-serif text-[28px] italic leading-tight text-ink-950 sm:text-[34px]">{invite.name} invited you. Get {invite.offer} off your first job.</p>
                <p className="mt-3 text-[15px] text-ink-500">Code <span className="font-mono font-bold tracking-widest text-ink-900">{code.toUpperCase()}</span> is already saved. It comes off your estimate automatically.</p>
                <ButtonLink to="/estimate" variant="accent" size="lg" className="mt-6" iconRight={<ArrowRight className="h-4 w-4" />}>Get my estimate</ButtonLink>
              </>
            ) : (
              <>
                <p className="font-semibold text-ink-950">That invitation link is not valid any more.</p>
                <p className="mt-2 text-[15px] text-ink-500">You can still see your price in two minutes, or ask your friend for their code.</p>
                <ButtonLink to="/estimate" variant="primary" className="mt-5" iconRight={<ArrowRight className="h-4 w-4" />}>Get an instant estimate</ButtonLink>
              </>
            )}
          </div>
        )}
      </PageHero>

      {p.enabled && (
        <>
          <section className="container-wide section pt-0">
            <SectionHeading eyebrow="How it works" title="Three steps," accent="no forms." />
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {steps.map((st, i) => (
                <Reveal key={st.title} delay={i * 0.08}>
                  <div className="card h-full p-7">
                    <div className="flex items-center justify-between">
                      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-white"><st.icon className="h-5 w-5" /></span>
                      <span className="font-serif text-[40px] italic leading-none text-ink-200">{i + 1}</span>
                    </div>
                    <h3 className="title-3 mt-6 text-ink-950">{st.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{st.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          {p.milestones.length > 0 && (
            <section className="container-wide pb-8">
              <Reveal>
                <div className="surface-dark rounded-[32px] p-8 sm:p-14">
                  <SectionHeading light eyebrow="Extra perks" title="The more friends," accent="the more you get." text="On top of your credit for every friend, these unlock as your friends’ jobs are done." />
                  <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[...p.milestones].sort((a, b) => a.count - b.count).map((m) => (
                      <div key={m.count} className="rounded-2xl bg-white/[0.06] p-6 ring-1 ring-inset ring-white/10">
                        <p className="font-serif text-[44px] italic leading-none text-flame-300">{m.count}</p>
                        <p className="mt-1 text-sm uppercase tracking-[0.14em] text-ink-200">friends</p>
                        <p className="mt-4 text-[16px] font-medium text-white">{m.perk}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            </section>
          )}

          <section className="container-x section">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
              <div>
                <SectionHeading eyebrow="The fine print" title="Simple rules," accent="kept simple." />
                <p className="lede mt-5 text-ink-500">Already a customer and cannot find your code? Message us and we will send your link again.</p>
                <ButtonA className="mt-6" variant="whatsapp" href={waLink(s.whatsapp, 'Hi, please send me my referral code.')} icon={<WhatsAppIcon className="h-4 w-4" />}>Ask for my code</ButtonA>
              </div>
              <ul className="space-y-3">
                {rulesFor(p).map((r) => (
                  <li key={r} className="flex gap-3 rounded-2xl bg-white p-5 text-[15px] text-ink-700 ring-1 ring-black/[0.05]"><CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-flame-500" />{r}</li>
                ))}
                <li className="flex gap-3 rounded-2xl bg-white p-5 text-[15px] text-ink-700 ring-1 ring-black/[0.05]"><MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-flame-500" />Questions? Call or WhatsApp {s.ownerName} on {s.phone}.</li>
              </ul>
            </div>
          </section>
        </>
      )}

      <CtaBand image={PHOTOS.livingWarm} />
    </>
  );
}
