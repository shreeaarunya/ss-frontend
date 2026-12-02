import { motion } from 'framer-motion';
import { STORY, USPS } from '@/data/content';
import { PHOTOS } from '@/data/photos';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { Media } from '@/components/ui/Media';
import { PortraitPlaceholder, SoftBackdrop } from '@/components/brand/Art';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { CtaBand, Reveal } from '@/components/site/SiteBits';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Splits "From ₹50 to all of Goa." so the last words can take the serif accent. */
function splitHeadline(h: string): [string, string] {
  const words = h.trim().split(/\s+/);
  if (words.length < 3) return [h, ''];
  const cut = Math.max(1, words.length - 3);
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

export default function AboutPage() {
  useTitle('Our story');
  const s = useDB((st) => st.settings);
  const about = useDB((st) => st.site.about);
  const initials = s.ownerName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const [lead, ...rest] = about.story.map((p) => p.trim()).filter(Boolean);
  const [h1, h2] = splitHeadline(about.headline);

  return (
    <>
      {/* hero */}
      <section className="relative overflow-hidden">
        <SoftBackdrop />
        <div className="container-wide relative grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:pb-24">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            <p className="eyebrow">Our story</p>
            <h1 className="title-xl mt-6 text-ink-950">
              {h1} {h2 && <em className="accent">{h2}</em>}
            </h1>
            <p className="lede mt-7 max-w-xl text-ink-600">{about.intro}</p>
            <div className="mt-10 flex items-center gap-4">
              <span className="h-px w-10 bg-flame-500" />
              <span className="text-[15px] text-ink-600">Founded 17 September 2017 by <span className="font-semibold text-ink-950">{s.ownerName}</span></span>
            </div>
          </motion.div>
          <motion.figure initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease: EASE }} className="mx-auto w-full max-w-[460px] lg:ml-auto lg:mr-0">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[40px] bg-ink-900 shadow-lift">
              <Media src={about.photo} alt={s.ownerName} eager className="absolute inset-0 h-full w-full" fallback={<PortraitPlaceholder initials={initials} className="absolute inset-0" />} />
            </div>
            <figcaption className="mt-4 text-center text-[14px] text-ink-500">{about.photoCaption}</figcaption>
          </motion.figure>
        </div>
      </section>

      {/* story */}
      <section className="container-x section">
        <Reveal>
          <p className="max-w-4xl font-serif text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.25] text-ink-950">{lead}</p>
        </Reveal>
        <div className="mt-14 grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <Reveal className="space-y-6 text-[18px] leading-[1.7] text-ink-600">
            {rest.map((p, i) => <p key={i}>{p}</p>)}
          </Reveal>
          <Reveal delay={0.08}>
            <div className="card p-8">
              <p className="text-[18px] font-semibold tracking-[-0.015em] text-ink-950">The early days weren’t easy</p>
              <ul className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink-600">
                {STORY.challenges.map((c) => (
                  <li key={c} className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-flame-500" />{c}</li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* quote */}
      <section className="container-wide pb-20 sm:pb-28">
        <div className="surface-dark relative overflow-hidden rounded-[40px] px-6 py-16 sm:px-14 sm:py-24">
          <Reveal>
            <span className="font-serif text-[110px] leading-[0.5] text-flame-400">“</span>
            <blockquote className="mt-4 max-w-4xl font-serif text-[clamp(2rem,4vw,3.4rem)] leading-[1.15] text-white">{about.quote}</blockquote>
            <p className="mt-8 text-[16px] text-white/70">{s.ownerName}, founder</p>
          </Reveal>
        </div>
      </section>

      {/* timeline */}
      <section className="overflow-hidden pb-20 sm:pb-28">
        <div className="container-wide">
          <SectionHeading eyebrow="The journey" title="One job" accent="at a time." />
        </div>
        <div className="scrollbar-none mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 sm:px-8 xl:px-[max(2rem,calc((100vw-1360px)/2+2rem))]">
          {about.timeline.map((t, i) => (
            <Reveal key={t.title + i} className="w-[78vw] shrink-0 snap-start sm:w-[340px]" delay={i * 0.06}>
              <div className="card flex h-full flex-col p-8">
                <p className="font-serif text-[40px] italic leading-none text-flame-600">{t.when}</p>
                <p className="mt-8 text-[20px] font-semibold tracking-[-0.02em] text-ink-950">{t.title}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{t.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* behind the scenes */}
      {about.gallery.length > 0 && (
        <section className="container-wide pb-20 sm:pb-28">
          <SectionHeading eyebrow="Behind the scenes" title="On the" accent="job." />
          <div className="mt-12 grid auto-rows-[200px] grid-cols-2 gap-4 md:auto-rows-[240px] md:grid-cols-4">
            {about.gallery.map((src, i) => (
              <Reveal key={src + i} className={i % 5 === 0 ? 'col-span-2 row-span-2' : ''} delay={(i % 4) * 0.04}>
                <Media src={src} alt="" className="h-full w-full rounded-[24px]" />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* mission and values */}
      <section className="bg-mist-100">
        <div className="container-x section">
          <Reveal>
            <p className="eyebrow">Our mission</p>
            <p className="mt-6 max-w-4xl font-serif text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.25] text-ink-950">{about.mission}</p>
          </Reveal>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {USPS.map((u, i) => (
              <Reveal key={u.title} delay={(i % 3) * 0.06}>
                <div className="card h-full p-7">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-flame-50 ring-1 ring-flame-200">
                    <u.icon className="h-6 w-6 text-flame-700" strokeWidth={1.7} />
                  </span>
                  <p className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-ink-950">{u.title}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink-500">{u.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* family of brands */}
      <section className="container-x section">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <SectionHeading eyebrow="Growing together" title="A family of" accent="businesses." text={about.quote2} />
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2">
            {STORY.brands.map((b, i) => (
              <Reveal key={b.name} delay={i * 0.06}>
                <div className="surface-dark h-full rounded-[28px] p-8">
                  <p className="font-serif text-[30px] italic text-white">{b.name}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/75">{b.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <CtaBand image={PHOTOS.houseDusk} />
    </>
  );
}
