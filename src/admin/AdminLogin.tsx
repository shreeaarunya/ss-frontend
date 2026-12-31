import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useUI } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { PREVIEW } from '@/lib/config';
import { adminToken, api } from '@/lib/api';
import { LogoMark } from '@/components/brand/Brand';
import { Field, Input } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';

export default function AdminLogin() {
  useTitle('Admin sign-in');
  const signedIn = useUI((s) => s.adminSignedIn);
  const signIn = useUI((s) => s.signIn);
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/admin';
  if (signedIn && (PREVIEW || adminToken.get())) return <Navigate to={from} replace />;

  const enter = () => {
    signIn();
    nav(from, { replace: true });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (PREVIEW) return enter();
    if (!password) return setError('Type the admin password.');
    setBusy(true);
    setError('');
    api<{ token: string }>('/auth/password', { body: { password } })
      .then((r) => {
        adminToken.set(r.token);
        enter();
      })
      .catch((er: Error) => {
        setBusy(false);
        setError(er.message);
      });
  };

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-mist-50 px-5 py-12">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-flame-200/50 blur-[110px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-ink-200/50 blur-[120px]" aria-hidden />
      <div className="relative w-full max-w-md">
        <form onSubmit={submit} className="card p-7 sm:p-10">
          <LogoMark className="h-14" />
          <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink-950">Admin panel</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-ink-500">Enquiries, quotations, jobs and settings for Sutar Solutions.</p>
          {PREVIEW ? (
            <p className="mt-6 rounded-2xl bg-mist-100 p-4 text-[14px] leading-relaxed text-ink-600">This is the preview with sample data, so there is no password. Nothing you do here is sent to anyone.</p>
          ) : (
            <Field label="Password" htmlFor="admin-password" className="mt-7" error={error}>
              {/* Lets the phone or browser save the password under a name. */}
              <input type="text" name="username" autoComplete="username" value="Sutar Solutions admin" readOnly hidden />
              <div className="relative">
                <Input id="admin-password" name="password" type={shown ? 'text' : 'password'} autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!error} className="pr-12" />
                <button type="button" onClick={() => setShown((x) => !x)} className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-ink-500 hover:bg-mist-100 hover:text-ink-950" aria-label={shown ? 'Hide the password' : 'Show the password'}>
                  {shown ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </Field>
          )}
          <Button type="submit" full size="lg" className="mt-5" loading={busy}>{PREVIEW ? 'Open the admin panel' : 'Sign in'}</Button>
        </form>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-1 text-[14px] text-ink-500">
          <Link to="/" className="inline-flex h-11 items-center gap-1.5 font-medium text-ink-700 hover:text-ink-950"><ArrowLeft className="h-4 w-4" />Back to the website</Link>
          <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-4 w-4" />Only for the owner</span>
        </div>
      </div>
    </div>
  );
}
