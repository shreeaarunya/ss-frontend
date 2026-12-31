import { useState } from 'react';
import type { Faq } from '@/types';
import { useDB } from '@/store/db';
import { waLink } from '@/lib/utils';
import { ButtonA } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Controls';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { CtaBand, FaqList, PageHero } from '@/components/site/SiteBits';

const CATS: Array<Faq['category'] | 'All'> = ['All', 'General', 'CCTV', 'Electrical', 'Security', 'Payments'];

export default function FaqPage() {
  const faqs = useDB((s) => s.faqs);
  const whatsapp = useDB((s) => s.settings.whatsapp);
  const [cat, setCat] = useState<(typeof CATS)[number]>('All');
  const list = faqs.filter((f) => cat === 'All' || f.category === cat);
  const cats = CATS.filter((c) => c === 'All' || faqs.some((f) => f.category === c));
  return (
    <>
      <PageHero eyebrow="Questions" title={<>Straight <em className="accent">answers.</em></>} text="About prices, site visits, warranty and payments.">
        <Tabs value={cat} onChange={setCat} items={cats.map((c) => ({ value: c, label: c, count: c === 'All' ? faqs.length : faqs.filter((f) => f.category === c).length }))} />
      </PageHero>
      <section className="container-x pb-4 sm:pb-10">
        <div className="max-w-4xl">
          <FaqList key={cat} items={list} />
          <div className="mt-7 flex flex-col gap-4 rounded-[24px] bg-mist-100 p-5 sm:mt-10 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <p className="text-[17px] font-semibold tracking-[-0.015em] text-ink-950">Did not find your question?</p>
            <ButtonA href={waLink(whatsapp, 'Hi, I have a question about ')} variant="whatsapp" size="lg" icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>Ask on WhatsApp</ButtonA>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
