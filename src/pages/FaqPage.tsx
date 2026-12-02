import { useState } from 'react';
import type { Faq } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { Tabs } from '@/components/ui/Controls';
import { CtaBand, FaqList, PageHero } from '@/components/site/SiteBits';

const CATS: Array<Faq['category'] | 'All'> = ['All', 'General', 'CCTV', 'Electrical', 'Security', 'Payments'];

export default function FaqPage() {
  useTitle('FAQ');
  const faqs = useDB((s) => s.faqs);
  const [cat, setCat] = useState<(typeof CATS)[number]>('All');
  const list = faqs.filter((f) => cat === 'All' || f.category === cat);
  return (
    <>
      <PageHero eyebrow="FAQ" title="Questions, answered" text="Straight answers about prices, site visits, warranty and payments." />
      <section className="container-x max-w-4xl py-14">
        <Tabs value={cat} onChange={setCat} items={CATS.map((c) => ({ value: c, label: c, count: c === 'All' ? faqs.length : faqs.filter((f) => f.category === c).length }))} />
        <FaqList key={cat} className="mt-6" items={list} />
      </section>
      <CtaBand title="Still unsure? Get a price" />
    </>
  );
}
