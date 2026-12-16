'use client';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { usePathname } from 'next/navigation';
import { z } from 'zod';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { request, type Profile } from '@/lib/api';
import { Button, Brand, Issue, CTA, Loading } from './ui';
const names: Record<string, string> = {
  signup: 'Create your account',
  login: 'Welcome back',
  'forgot-password': 'Reset your password',
  'reset-password': 'Set a new password',
  'verify-email': 'Check your inbox',
  'auth/callback': 'Checking your session',
  'session-expired': 'Your session has expired',
};
type Credentials = { email: string; password: string; name: string; otp: string };
export default function Auth() {
  const page = usePathname().slice(1),
    login = page === 'login',
    signup = page === 'signup',
    verify = page === 'verify-email',
    reset = page === 'reset-password',
    callback = page === 'auth/callback';
  const [show, see] = useState(false),
    [error, fail] = useState<unknown>(),
    [note, say] = useState(''),
    [count, tick] = useState(0),
    [busy, set] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { isSubmitting },
  } = useForm<Credentials>();
  useEffect(() => {
    if (callback) localStorage.setItem('session-change', crypto.randomUUID());
    if (callback)
      void request<Profile>('/me')
        .then(({ data }) => location.replace(data.onboardingComplete ? '/app' : '/onboarding'))
        .catch(fail);
    if (verify || reset) tick(30);
    if (login) {
      const m = new URLSearchParams(location.search).get('done');
      if (m)
        say(m === 'verified' ? 'Email verified. Sign in to continue.' : 'Password updated. Sign in again.');
    }
  }, [callback, login, verify, reset]);
  useEffect(() => {
    if (count) {
      const t = setTimeout(() => tick(count - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [count]);
  async function send(action: string, body: Partial<Credentials>) {
    set(true);
    fail(null);
    say('');
    try {
      if (action !== 'google' && !z.email().safeParse(body.email).success)
        throw Error('Enter a valid email.');
      const { data } = await request<{ url?: string }>('/auth/' + action, 'POST', body);
      if (action === 'google') {
        if (!data.url || new URL(data.url).protocol !== 'https:') throw Error('Invalid sign-in destination.');
        location.assign(data.url);
        return;
      }
      if (['login', 'reset-password'].includes(action))
        localStorage.setItem('session-change', crypto.randomUUID());
      if (action === 'resend' || (reset && action === 'forgot-password')) {
        say('If eligible, you’ll receive another code.');
        tick(60);
        return;
      }
      location.replace(
        (
          {
            register: '/verify-email',
            login: '/auth/callback',
            'forgot-password': '/reset-password',
            'reset-password': '/login?done=reset',
            'verify-email': '/login?done=verified',
          } as Record<string, string>
        )[action],
      );
    } catch (e) {
      fail(e);
    } finally {
      set(false);
    }
  }
  return (
    <main className="auth" id="main">
      <div className="stack">
        <Brand />
        <h1>{names[page]}</h1>
        {note && <p role="status">{note}</p>}
        <Issue error={error} />
        {callback || page === 'session-expired' ? (
          callback && !error ? (
            <Loading />
          ) : (
            <>
              <p>Sign in again to protect your account and access your records.</p>
              <CTA to="/login">Sign in again</CTA>
            </>
          )
        ) : (
          <>
            {(signup || login) && (
              <>
                <Button variant="outline" disabled={busy} onClick={() => send('google', {})}>
                  Continue with Google <ArrowRight />
                </Button>
                <small className="text-center">or use your email</small>
              </>
            )}
            {(verify || reset) && (
              <p>
                Enter the address you used and the latest six-digit {reset ? 'recovery' : 'verification'}{' '}
                code. Check spam if needed.
              </p>
            )}
            <form method="post" onSubmit={handleSubmit((v) => send(signup ? 'register' : page, v))}>
              {signup && (
                <label>
                  Display name
                  <input required maxLength={100} autoComplete="name" {...register('name')} />
                </label>
              )}
              <label>
                Email address
                <input required type="email" autoComplete="email" {...register('email')} />
              </label>
              {(verify || reset) && (
                <label>
                  Six-digit code
                  <input
                    required
                    pattern="[0-9]{6}"
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    {...register('otp')}
                  />
                </label>
              )}
              {(signup || login || reset) && (
                <label>
                  {reset ? 'New password' : 'Password'}
                  <span className="password">
                    <input
                      required
                      minLength={login ? 1 : 8}
                      maxLength={128}
                      type={show ? 'text' : 'password'}
                      placeholder={login ? '' : 'At least 8 characters'}
                      autoComplete={login ? 'current-password' : 'new-password'}
                      {...register('password')}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      aria-label={show ? 'Hide password' : 'Show password'}
                      onClick={() => see(!show)}
                    >
                      {show ? <EyeOff /> : <Eye />}
                    </Button>
                  </span>
                </label>
              )}
              {login && <Link href="/forgot-password">Forgot password?</Link>}
              <Button disabled={isSubmitting || busy}>
                {busy
                  ? 'Please wait…'
                  : login
                    ? 'Sign in'
                    : signup
                      ? 'Create account'
                      : verify
                        ? 'Verify email'
                        : reset
                          ? 'Change password'
                          : 'Send recovery code'}
              </Button>
              {(verify || reset) && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={count > 0 || busy}
                  onClick={() => send(verify ? 'resend' : 'forgot-password', { email: getValues('email') })}
                >
                  Resend code {count > 0 ? 'in ' + count + 's' : ''}
                </Button>
              )}
            </form>
            {login ? (
              <div className="spread">
                <Link href="/signup">Create an account</Link>
                <Link href="/verify-email">Verify email</Link>
              </div>
            ) : (
              <Link href="/login">Back to sign in</Link>
            )}
            <small>
              Development access · Test data only. <Link href="/privacy">Privacy</Link> ·{' '}
              <Link href="/terms">Terms</Link>
            </small>
          </>
        )}
      </div>
      <aside>
        <Image src="/campus.webp" fill alt="Students together on campus" sizes="50vw" />
        <div>
          <ShieldCheck />
          <h2>
            Less guesswork.
            <br />
            More campus life.
          </h2>
        </div>
      </aside>
    </main>
  );
}
