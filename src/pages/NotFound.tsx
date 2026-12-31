import { ArrowRight } from 'lucide-react';
import { useTitle } from '@/lib/hooks';
import { useDB } from '@/store/db';
import { telHref } from '@/lib/utils';
import { ButtonLink } from '@/components/ui/Button';
import { SoftBackdrop } from '@/components/brand/Art';
import { LogoMark } from '@/components/brand/Brand';

export default function NotFound() {
  useTitle('Page not found');
  const phone = useDB((s) => s.settings.phone);
  return (
    <section className="relative overflow-hidden">
      <SoftBackdrop />
      <div className="container-x relative grid min-h-[64svh] place-items-center py-14 text-center">
        <div className="w-full max-w-md">
          <LogoMark className="mx-auto h-20" />
          <h1 className="title-1 mt-7 text-ink-950">This page <em className="accent">went dark.</em></h1>
          <p className="lede mt-4 text-ink-600">The link may be old or mistyped. Your price is still one tap away.</p>
          <div className="mt-8 grid gap-2.5 sm:flex sm:justify-center">
            <ButtonLink to="/estimate" variant="accent" size="xl" iconRight={<ArrowRight className="h-4 w-4" />}>Get an instant price</ButtonLink>
            <ButtonLink to="/" variant="outline" size="xl">Home page</ButtonLink>
          </div>
          <p className="mt-6 text-[15px] text-ink-600">Or call <a href={telHref(phone)} className="font-semibold text-ink-950 underline decoration-flame-400 decoration-2 underline-offset-4">{phone}</a></p>
        </div>
      </div>
    </section>
  );
}
