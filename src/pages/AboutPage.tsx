import { STORY, USPS } from '@/data/content';
import { PHOTOS } from '@/data/photos';
import { useDB } from '@/store/db';
import { waLink } from '@/lib/utils';
import { Media } from '@/components/ui/Media';
import { PortraitPlaceholder } from '@/components/brand/Art';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { FeatureGrid } from '@/components/site/PageParts';
import { HeroButtons, PhotoHero } from '@/components/site/PhotoHero';
import { CtaBand, Reveal } from '@/components/site/SiteBits';

/** Splits "From ₹50 to all of Goa." so the last words can take the serif accent. */
function splitHeadline(h: string): [string, string] {
  const words = h.trim().split(/\s+/);
  if (words.length < 3) return [h, ''];
  const cut = Math.max(1, words.length - 3);
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

export default function AboutPage() {
  const s = useDB((st) => st.settings);
  const about = useDB((st) => st.site.about);
  const initials = s.ownerName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const [lead, ...rest] = about.story.map((p) => p.trim()).filter(Boolean);
  const [h1, h2] = splitHeadline(about.headline);

  return (
    <>
      <PhotoHero
        eyebrow="Our story"
        title={h1}
        accent={h2}
        text={about.intro}
        image={about.photo}
        alt={about.photoCaption || s.ownerName}
        crop="object-[50%_30%]"
        fallback={<PortraitPlaceholder initials={initials} className="absolute inset-0" />}
      >
        <p className="mt-4 flex items-center gap-3.5 text-[15px] leading-snug text-ink-600 lg:mt-7">
          <span className="h-px w-8 shrink-0 bg-flame-500" />
          <span>Founded on 17 September 2017 by <span className="font-semibold text-ink-950">{s.ownerName}</span></span>
        </p>
        <HeroButtons price="Get an instant price" whatsapp={waLink(s.whatsapp, 'Hi Sankesh, I would like to talk about some work.')} label="Message Sankesh" />
      </PhotoHero>

      {/* story */}
      <section className="bg-white">
        <div className="container-x section">
          <Reveal>
            <p className="max-w-4xl font-serif text-[clamp(1.6rem,3vw,2.5rem)] leading-[1.25] text-ink-950">{lead}</p>
          </Reveal>
          <div className="mt-8 grid gap-8 sm:mt-14 lg:grid-cols-[1.2fr_0.8fr] lg:gap-12">
            <Reveal className="space-y-5 text-[17px] leading-[1.65] text-ink-600 sm:space-y-6 sm:text-[18px] sm:leading-[1.7]">
              {rest.map((p, i) => <p key={i}>{p}</p>)}
            </Reveal>
            <Reveal delay={0.05}>
              <div className="rounded-[24px] bg-mist-50 p-6 ring-1 ring-ink-900/[0.06] sm:rounded-[28px] sm:p-8">
                <p className="text-[18px] font-semibold tracking-[-0.015em] text-ink-950">The early days weren’t easy</p>
                <ul className="mt-4 space-y-3.5 text-[15px] leading-relaxed text-ink-600 sm:mt-5">
                  {STORY.challenges.map((c) => (
                    <li key={c} className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-flame-500" />{c}</li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* quote */}
      <section className="container-wide pt-14 sm:pt-24">
        <div className="surface-dark relative overflow-hidden rounded-[30px] px-6 py-10 sm:rounded-[40px] sm:px-14 sm:py-24">
          <Reveal>
            <p aria-hidden className="h-8 font-serif text-[88px] leading-none text-flame-400 sm:h-12 sm:text-[120px]">“</p>
            <blockquote className="mt-4 max-w-4xl font-serif text-[clamp(1.85rem,4vw,3.4rem)] leading-[1.15] text-white">{about.quote}</blockquote>
            <p className="mt-6 text-[16px] text-white/75 sm:mt-8">{s.ownerName}, founder</p>
          </Reveal>
        </div>
      </section>

      {/* timeline */}
      <section className="overflow-hidden py-14 sm:py-24">
        <div className="container-wide">
          <SectionHeading eyebrow="The journey" title="One job" accent="at a time." />
        </div>
        <ol className="scrollbar-none mt-7 flex snap-x snap-mandatory scroll-px-5 gap-3.5 overflow-x-auto overscroll-x-contain px-5 pb-6 sm:mt-12 sm:scroll-px-8 sm:gap-5 sm:px-8 xl:scroll-px-[max(2rem,calc((100vw-1360px)/2+2rem))] xl:px-[max(2rem,calc((100vw-1360px)/2+2rem))]">
          {about.timeline.map((t, i) => (
            <li key={t.title + i} className="card flex w-[74vw] max-w-[300px] shrink-0 snap-start flex-col p-6 sm:w-[340px] sm:max-w-none sm:p-8">
              <p className="font-serif text-[34px] italic leading-none text-flame-600 sm:text-[40px]">{t.when}</p>
              <p className="mt-6 text-[19px] font-semibold tracking-[-0.02em] text-ink-950 sm:mt-8 sm:text-[20px]">{t.title}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{t.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* behind the scenes */}
      {about.gallery.length > 0 && (
        <section className="container-wide pb-14 sm:pb-24">
          <SectionHeading eyebrow="Behind the scenes" title="On the" accent="job." />
          <div className="mt-7 grid auto-rows-[44vw] grid-cols-2 gap-2.5 sm:mt-12 sm:auto-rows-[240px] sm:gap-4 md:grid-cols-4">
            {about.gallery.map((src, i) => (
              <Media key={src + i} src={src} alt="Our team at work" sizes={i % 5 === 0 ? '(min-width: 768px) 50vw, 100vw' : '(min-width: 768px) 25vw, 50vw'} className={i % 5 === 0 ? 'col-span-2 row-span-2 rounded-[24px]' : 'rounded-[20px] sm:rounded-[24px]'} />
            ))}
          </div>
        </section>
      )}

      {/* mission and values */}
      <section className="bg-mist-100">
        <div className="container-x section">
          <Reveal>
            <p className="eyebrow">Our mission</p>
            <p className="mt-5 max-w-4xl font-serif text-[clamp(1.6rem,3vw,2.5rem)] leading-[1.25] text-ink-950">{about.mission}</p>
          </Reveal>
          <Reveal className="mt-8 sm:mt-14"><FeatureGrid items={USPS} /></Reveal>
        </div>
      </section>

      {/* family of brands */}
      <section className="container-x pb-2 pt-14 sm:py-24">
        <div className="grid gap-7 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
          <Reveal>
            <SectionHeading eyebrow="Growing together" title="A family of" accent="businesses." text={about.quote2} />
          </Reveal>
          <Reveal className="grid gap-3 sm:grid-cols-2 sm:gap-5" delay={0.05}>
            {STORY.brands.map((b) => (
              <div key={b.name} className="surface-dark rounded-[24px] p-6 sm:rounded-[28px] sm:p-8">
                <p className="font-serif text-[27px] italic leading-tight text-white sm:text-[30px]">{b.name}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-white/75 sm:mt-2">{b.text}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>
      <CtaBand image={PHOTOS.houseDusk} />
    </>
  );
}
