import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { uid } from '@/lib/utils';
import { PREVIEW } from '@/lib/config';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  action?: { label: string; href: string; onClick?: () => void };
}

interface UIState {
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id' | 'tone'> & { tone?: ToastTone }) => void;
  dismiss: (id: string) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  adminSignedIn: boolean;
  signIn: () => void;
  signOut: () => void;
  bannerHidden: boolean;
  hideBanner: () => void;
}

export const useUI = create<UIState>()(
  persist(
    (set, get) => ({
      toasts: [],
      toast: (t) => {
        const id = uid('t_');
        set((s) => ({ toasts: [...s.toasts.slice(-3), { tone: 'success', ...t, id }] }));
        // Something to press needs more time than something to read.
        setTimeout(() => get().dismiss(id), t.action ? 12_000 : 4800);
      },
      dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
      helpOpen: false,
      setHelpOpen: (open) => set({ helpOpen: open }),
      adminSignedIn: false,
      signIn: () => set({ adminSignedIn: true }),
      signOut: () => {
        set({ adminSignedIn: false });
        // With a backend: save what is pending, forget the sign-in, and reload so no data stays in memory.
        if (!PREVIEW) void import('./sync').then((m) => m.stopAdmin()).finally(() => window.location.assign('/admin/login'));
      },
      bannerHidden: false,
      hideBanner: () => set({ bannerHidden: true }),
    }),
    {
      name: 'sutar-solutions-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ adminSignedIn: s.adminSignedIn, bannerHidden: s.bannerHidden }),
    },
  ),
);

export const toast = (t: Omit<Toast, 'id' | 'tone'> & { tone?: ToastTone }) => useUI.getState().toast(t);
