import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowRight, CircleCheck, Gift, Sparkles, Wrench } from 'lucide-react';
import { useDB } from '@/store/db';
import { howSent, useFeatures } from '@/store/features';
import { useTitle } from '@/lib/hooks';
import { waLink } from '@/lib/utils';
import { lookupReferral, type ReferralLookup } from '@/lib/actions';
import { describeProgram, offerText, rewardText, rulesFor } from '@/lib/referrals';
import { rememberReferral } from '@/lib/source';
import { ButtonA, ButtonLink } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { FeatureGrid } from '@/components/site/PageParts';
import { CtaBand, PageHero, Reveal } from '@/components/site/SiteBits';
import { PHOTOS } from '@/data/photos';

/** /refer explains the programme; /r/CODE is a friend's invite link. */
export default function ReferPage() {
  const { code } = useParams();
  const s = useDB((st) => st.settings);
  const sent = howSent(useFeatures());
  const p = s.referral;
  const [invite, setInvite] = useState<ReferralLookup | null>(null);
  useTitle(code && 'You have been invited');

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
    { icon: Gift, title: 'Share your code', text: `Your code and link are on your private estimate page${sent ? `, the link we sent you ${sent}` : ''}.` },
    { icon: Wrench, title: 'Your friend gets their work done', text: `They open your link or enter your code in the estimator and get ${offerText(p.friendOffer)} off their first job.` },
    { icon: Sparkles, title: 'You get credit', text: `Once their work is ${p.earnOn === 'accepted' ? 'confirmed' : 'done'}, ${rewardText(p)} comes off your next job with us.${sent ? ` We tell you ${sent} when it is ready.` : ''}` },
  ];

  return (
    <>
      <PageHero wide eyebrow={code ? 'You have been invited' : 'Refer and earn'} title={<>Share the trust. <em className="accent">You both save.</em></>} text={p.enabled ? describeProgram(p) : 'Our referral programme is paused right now. You can still get an instant price.'}>
        {code && invite && (
          <div className="card max-w-xl p-6 sm:p-8">
            {invite.valid ? (
              <>
                <p className="font-serif text-[30px] italic leading-[1.15] text-ink-950 sm:text-[36px]">{invite.name} invited you. Get {invite.offer} off your first job.</p>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-600">The code <span className="font-mono font-semibold tracking-widest text-ink-950">{code.toUpperCase()}</span> is saved. It comes off your price by itself.</p>
                <ButtonLink to="/estimate" variant="accent" size="xl" className="mt-6 w-full sm:w-auto" iconRight={<ArrowRight className="h-4 w-4" />}>Get my price</ButtonLink>
              </>
            ) : (
              <>
                <p className="text-[19px] font-semibold tracking-[-0.02em] text-ink-950">That invitation is not valid any more.</p>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-600">You can still see your price in a minute, or ask your friend for their code.</p>
                <ButtonLink to="/estimate" size="lg" className="mt-5 w-full sm:w-auto" iconRight={<ArrowRight className="h-4 w-4" />}>Get an instant price</ButtonLink>
              </>
            )}
          </div>
        )}
      </PageHero>

      {p.enabled && (
        <>
          <section className="container-wide pb-14 sm:pb-24">
            <SectionHeading eyebrow="How it works" title="Three steps," accent="no forms." />
            <Reveal className="mt-6 sm:mt-12"><FeatureGrid items={steps} /></Reveal>
          </section>

          {p.milestones.length > 0 && (
            <section className="container-wide">
              <div className="surface-dark rounded-[30px] px-5 py-9 sm:rounded-[40px] sm:p-14">
                <SectionHeading light eyebrow="Extra perks" title="The more friends," accent="the more you get." text="On top of your credit for every friend, these unlock as your friends’ jobs are done." />
                <ul className="mt-7 grid gap-2.5 sm:mt-10 sm:grid-cols-3 sm:gap-4">
                  {[...p.milestones].sort((a, b) => a.count - b.count).map((m) => (
                    <li key={m.count} className="flex items-center gap-4 rounded-2xl bg-white/[0.08] p-4 ring-1 ring-inset ring-white/15 sm:block sm:p-6">
                      <p className="w-16 shrink-0 text-center sm:w-auto sm:text-left">
                        <span className="block font-serif text-[36px] italic leading-none text-flame-300 sm:text-[44px]">{m.count}</span>
                        <span className="mt-1 block text-[13px] text-white/75">friends</span>
                      </p>
                      <p className="text-[16px] font-medium leading-snug text-white sm:mt-4">{m.perk}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <section className="container-x pb-2 pt-14 sm:py-24">
            <div className="grid gap-7 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
              <div>
                <SectionHeading eyebrow="The fine print" title="Simple rules," accent="kept simple." />
                <p className="lede mt-4 text-ink-500 sm:mt-5">Already a customer and cannot find your code? Message us and we send your link again.</p>
                <ButtonA className="mt-5 w-full sm:w-auto" size="lg" variant="whatsapp" href={waLink(s.whatsapp, 'Hi, please send me my referral code.')} icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>Ask for my code</ButtonA>
              </div>
              <ul className="card divide-y divide-ink-900/[0.07] px-5 sm:px-7">
                {rulesFor(p).map((r) => (
                  <li key={r} className="flex gap-3 py-4 text-[15px] leading-relaxed text-ink-700"><CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-flame-600" />{r}</li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      <CtaBand image={PHOTOS.livingWarm} />
    </>
  );
}
