import { useState } from 'react';

/** Brings the first field with a problem into view and puts the cursor there. */
export function showFirstError() {
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (el?.matches('input, textarea, select')) el.focus({ preventScroll: true });
  }, 30);
}

/**
 * Checks a form. `problems` names every field that is not right yet, with what to tell the visitor.
 * Nothing shows until they press send; after that each note goes away as soon as its field is right.
 */
export function useFormCheck(problems: Record<string, string | false | undefined>) {
  const [tried, setTried] = useState(false);
  const found = Object.fromEntries(Object.entries(problems).filter(([, note]) => note)) as Record<string, string>;
  const good = Object.keys(found).length === 0;
  return {
    errors: tried ? found : ({} as Record<string, string>),
    /** Call when the visitor presses send: true if everything is filled in. */
    ok: (): boolean => {
      setTried(!good);
      if (!good) showFirstError();
      return good;
    },
  };
}
