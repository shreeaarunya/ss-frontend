import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Phone, RotateCw } from 'lucide-react';
import { DEFAULT_SETTINGS } from '@/data/content';
import { telHref, waLink } from '@/lib/utils';
import { reloadOnce } from '@/lib/reload';
import { Button, ButtonA } from '@/components/ui/Button';
import { LogoMark, WhatsAppIcon } from '@/components/brand/Brand';

/**
 * Shown when a page breaks. Right after an update an open tab can ask for a file that no longer
 * exists; reloading fixes that, so it happens once by itself.
 */
export function RouteError() {
  const err = useRouteError();
  const missingFile = err instanceof Error && /dynamically imported module|module script|Loading chunk|preload CSS/i.test(err.message);
  useEffect(() => {
    if (missingFile) reloadOnce();
    else console.error(err);
  }, [err, missingFile]);
  const { phone, whatsapp } = DEFAULT_SETTINGS;
  const code = isRouteErrorResponse(err) ? err.status : undefined;
  return (
    <div className="grid min-h-dvh place-items-center bg-mist-50 px-6 py-12 text-center">
      <div className="w-full max-w-md">
        <LogoMark className="mx-auto h-16" />
        <h1 className="title-2 mt-6 text-ink-950">That did not load.</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-ink-600">Reload the page to try again. If it keeps happening, call or message us and we will help you right away.{code ? ` (${code})` : ''}</p>
        <div className="mt-7 grid gap-2.5">
          <Button size="xl" variant="accent" icon={<RotateCw className="h-[18px] w-[18px]" />} onClick={() => window.location.reload()}>Reload the page</Button>
          <div className="grid grid-cols-2 gap-2.5">
            <ButtonA href={telHref(phone)} variant="outline" size="lg" icon={<Phone className="h-[18px] w-[18px]" />}>Call</ButtonA>
            <ButtonA href={waLink(whatsapp, 'Hi, your website did not load for me. ')} variant="outline" size="lg" icon={<WhatsAppIcon className="h-[18px] w-[18px] text-[#15803d]" />}>WhatsApp</ButtonA>
          </div>
          <a href="/" className="mt-1 inline-flex h-11 items-center justify-center text-[15px] font-medium text-ink-700">Go to the home page</a>
        </div>
      </div>
    </div>
  );
}
