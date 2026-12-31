import { useNavigation } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';

/** A thin line at the top of the screen while the next page is on its way. */
export function PageProgress() {
  const { state } = useNavigation();
  return state === 'idle' ? null : <div role="progressbar" aria-label="Loading the page" className="page-progress no-print" />;
}

export function Loading() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-ink-400">
      <LoaderCircle className="h-7 w-7 animate-spin" aria-label="Loading" />
    </div>
  );
}
