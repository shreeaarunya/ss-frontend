import { useEffect } from 'react';
import { useDB } from '@/store/db';
import { ACCENTS } from '@/data/site';

/** Applies the accent colour chosen in Admin → Website. */
export function ThemeVars() {
  const accent = useDB((s) => s.site.theme.accent);

  useEffect(() => {
    const preset = ACCENTS[accent] ?? ACCENTS.filament;
    const style = document.documentElement.style;
    for (const [shade, rgb] of Object.entries(preset.scale)) style.setProperty(`--accent-${shade}`, rgb);
    style.setProperty('--grad-a', preset.gradient[0]);
    style.setProperty('--grad-b', preset.gradient[1]);
    style.setProperty('--grad-c', preset.gradient[2]);
  }, [accent]);

  return null;
}
