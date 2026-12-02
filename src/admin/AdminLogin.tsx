import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Info, LockKeyhole } from 'lucide-react';
import { useUI } from '@/store/ui';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { LogoMark } from '@/components/brand/Brand';

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}

export default function AdminLogin() {
  useTitle('Admin sign-in');
  const signedIn = useUI((s) => s.adminSignedIn);
  const signIn = useUI((s) => s.signIn);
  const owner = useDB((s) => s.settings.ownerName);
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/admin';
  if (signedIn) return <Navigate to={from} replace />;

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-ink-950 px-4 py-12">
      <div className="grid-glow absolute inset-0" />
      <div className="relative w-full max-w-md">
        <div className="rounded-[1.75rem] bg-white p-8 shadow-lift sm:p-10">
          <LogoMark className="h-14" />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-950">Sign in to the admin panel</h1>
          <p className="mt-1.5 text-mist-600">Enquiries, quotations, jobs and settings for Sutar Solutions.</p>
          <button
            type="button"
            onClick={() => { signIn(); nav(from, { replace: true }); }}
            className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-mist-300 bg-white font-semibold text-ink-900 shadow-sm transition hover:bg-mist-50"
          >
            <GoogleG />
            Continue with Google
          </button>
          <div className="mt-6 flex gap-3 rounded-xl bg-mist-50 p-4 text-sm text-mist-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
            <p>Preview: this signs you in straight away. Once the backend is connected, only {owner}’s Google account is allowed in.</p>
          </div>
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-ink-300"><LockKeyhole className="h-4 w-4" />Customers never see this page.</p>
      </div>
    </div>
  );
}
