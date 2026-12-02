import { ArrowRight } from 'lucide-react';
import { useTitle } from '@/lib/hooks';
import { ButtonLink } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Brand';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <section className="container-x grid min-h-[60vh] place-items-center py-20 text-center">
      <div>
        <LogoMark className="mx-auto h-20 opacity-80" />
        <p className="display mt-6 text-6xl text-ink-950">Page not found</p>
        <p className="mt-3 text-mist-600">The link may be old or mistyped. Try one of these instead.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/" variant="outline">Home</ButtonLink>
          <ButtonLink to="/estimate" iconRight={<ArrowRight className="h-4 w-4" />}>Get instant estimate</ButtonLink>
        </div>
      </div>
    </section>
  );
}
