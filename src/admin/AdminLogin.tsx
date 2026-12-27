import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Info, LockKeyhole } from 'lucide-react';
import { useUI } from '@/store/ui';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { LogoMark } from '@/components/brand/Brand';
import { Field, Input } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { PREVIEW } from '@/lib/config';
import { adminToken, api } from '@/lib/api';

interface AuthConfig { google: boolean; googleClientId: string | null; password: boolean }
interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
}
const gsi = () => (window as unknown as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;

/** With the backend: Google sign-in (only the owner's accounts are allowed) and/or the admin password. */
function LiveSignIn({ onDone }: { onDone: () => void }) {
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const gRef = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);

  useEffect(() => {
    let live = true;
    api<AuthConfig>('/auth/config').then((c) => { if (live) setConfig(c); }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const el = gRef.current;
    const clientId = config?.googleClientId;
    if (!config?.google || !clientId || !el) return;
    const finish = (r: { token: string }) => { adminToken.set(r.token); done.current(); };
    const init = () => {
      const g = gsi();
      if (!g) return;
      g.initialize({
        client_id: clientId,
        callback: (r) => {
          setBusy(true);
          setError('');
          api<{ token: string }>('/auth/google', { body: { credential: r.credential } }).then(finish).catch((e: Error) => { setBusy(false); setError(e.message); });
        },
      });
      g.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: Math.min(el.clientWidth || 320, 400) });
    };
    if (gsi()) {
      init();
      return;
    }
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.async = true;
    sc.onload = init;
    sc.onerror = () => setError('Google sign-in could not load. Check the internet connection and reload.');
    document.head.appendChild(sc);
  }, [config]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError('');
    api<{ token: string }>('/auth/password', { body: { password } })
      .then((r) => { adminToken.set(r.token); done.current(); })
      .catch((er: Error) => { setBusy(false); setError(er.message); });
  };

  return (
    <div className="mt-8 space-y-5">
      {!config && !error && <p className="animate-pulse text-sm text-mist-500">Loading sign-in…</p>}
      {config?.google && <div ref={gRef} className="flex min-h-[44px] justify-center" />}
      {config?.google && config.password && <p className="text-center text-xs font-semibold uppercase tracking-wider text-mist-400">or</p>}
      {config?.password && (
        <form onSubmit={submit} className="space-y-3">
          <Field label="Admin password" htmlFor="admin-password">
            <Input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" full size="lg" loading={busy}>Sign in</Button>
        </form>
      )}
      {config && !config.google && !config.password && <p className="text-sm text-mist-600">Sign-in is not set up on the server yet. Add GOOGLE_CLIENT_ID and ADMIN_EMAILS, or ADMIN_PASSWORD, to the backend settings.</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}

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
  if (signedIn && (PREVIEW || adminToken.get())) return <Navigate to={from} replace />;

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-ink-950 px-4 py-12">
      <div className="grid-glow absolute inset-0" />
      <div className="relative w-full max-w-md">
        <div className="rounded-[1.75rem] bg-white p-8 shadow-lift sm:p-10">
          <LogoMark className="h-14" />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-950">Sign in to the admin panel</h1>
          <p className="mt-1.5 text-mist-600">Enquiries, quotations, jobs and settings for Sutar Solutions.</p>
          {!PREVIEW && <LiveSignIn onDone={() => { signIn(); nav(from, { replace: true }); }} />}
          {PREVIEW && <><button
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
          </div></>}
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-ink-300"><LockKeyhole className="h-4 w-4" />Customers never see this page.</p>
      </div>
    </div>
  );
}
