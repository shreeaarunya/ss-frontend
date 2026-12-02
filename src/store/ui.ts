import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { uid } from '@/lib/utils';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  action?: { label: string; href: string };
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
        setTimeout(() => get().dismiss(id), 4800);
      },
      dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
      helpOpen: false,
      setHelpOpen: (open) => set({ helpOpen: open }),
      adminSignedIn: false,
      signIn: () => set({ adminSignedIn: true }),
      signOut: () => set({ adminSignedIn: false }),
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
