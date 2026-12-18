'use client';
import { useState, useEffect, useRef } from 'react';
import { useDestination } from '@/lib/account';
import { useForm } from 'react-hook-form';
import { usePathname } from 'next/navigation';
import { z } from 'zod';
import { Depth } from './depth';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { request, deadline, Fault, type Profile } from '@/lib/api';
import { Button, Brand, Issue, CTA, Loading, useRemaining } from './ui';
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
  return <AuthScreen />;
}

export function AuthScreen({ preview = false }: { preview?: boolean }) {
  const page = usePathname().slice(1),
    login = page === 'login',
    signup = page === 'signup',
    verify = page === 'verify-email',
    reset = page === 'reset-password',
    callback = page === 'auth/callback';
  const entry = login || signup;
  const restricted = signup && preview;
  const session = useDestination(entry);
  useEffect(() => {
    if (entry && !session.checking && session.destination) location.replace(session.destination);
  }, [entry, session.checking, session.destination]);
  const [show, see] = useState(false),
    [error, fail] = useState<unknown>(),
    [note, say] = useState(''),
    lock = useRef(false),
    started = useRef(false),
    resendKey = reset ? 'recover-again' : 'verify-again',
    [until, tick] = useState(0),
    count = useRemaining(until),
    blocked = useRemaining(error instanceof Fault ? error.until : 0),
    [busy, set] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { isSubmitting },
  } = useForm<Credentials>();
  useEffect(() => {
    if (callback && started.current) return;
    if (callback) {
      started.current = true;
      localStorage.setItem('session-change', crypto.randomUUID());
    }
    if (callback)
      void request<Profile>('/me')
        .then(({ data }) => location.replace(data.onboardingComplete ? '/app' : '/onboarding'))
        .catch(fail);
    if (verify || reset) tick(Number(sessionStorage.getItem(resendKey)));
    const end = Math.max(deadline('auth'), deadline('provider'));
    if (!callback && end > Date.now())
      fail(new Fault(429, 'Please wait before trying again.', undefined, end));
    if (login) {
      const m = new URLSearchParams(location.search).get('done');
      if (m)
        say(m === 'verified' ? 'Email verified. Sign in to continue.' : 'Password updated. Sign in again.');
    }
  }, [callback, login, verify, reset, resendKey]);
  async function send(action: string, body: Partial<Credentials>) {
    if (lock.current || blocked) return;
    lock.current = true;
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
      if (action === 'reset-password') localStorage.setItem('session-change', crypto.randomUUID());
      if (['register', 'resend', 'forgot-password'].includes(action)) {
        // Local resend guard starts only after an accepted request.
        const next = Date.now() + 60000;
        sessionStorage.setItem(action === 'forgot-password' ? 'recover-again' : 'verify-again', String(next));
        tick(next);
      }
      if (action === 'resend' || (reset && action === 'forgot-password')) {
        say('If eligible, you’ll receive another code.');
        set(false);
        lock.current = false;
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
      lock.current = false;
      set(false);
    }
  }
  if (entry && (session.checking || session.destination || session.error))
    return (
      <main id="main" className="narrow stack">
        <Brand />
        {session.error ? (
          <Issue error={session.error} retry={() => void session.refetch()} />
        ) : (
          <h1 role="status">Checking your session…</h1>
        )}
      </main>
    );
  return (
    <main className="auth" id="main">
      <div className="stack">
        <Brand />
        <h1>{restricted ? 'Preview access' : names[page]}</h1>
        {entry && (
          <p>
            {restricted
              ? 'Email registration is closed during testing. Already invited? Verify your email or sign in.'
              : signup
              ? 'Create a free account with your email or Google.'
              : 'Sign in to continue to your student dashboard.'}
          </p>
        )}
        {note && <p role="status">{note}</p>}
        <Issue error={error} />
        {callback || page === 'session-expired' ? (
          callback && error instanceof Fault && error.status === 429 ? (
            <Button disabled={!!blocked} onClick={() => location.reload()}>
              Check session again
            </Button>
          ) : callback && !error ? (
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
                <Button variant="outline" className="googleAuth" disabled={busy || !!blocked} onClick={() => send('google', {})}>
                  <Image src="/google-g.svg" alt="" width={20} height={20} unoptimized />
                  Continue with Google <ArrowRight />
                </Button>
                {!restricted && <small className="text-center">or use your email</small>}
              </>
            )}
            {(verify || reset) && (
              <p>
                Enter the address you used and the latest six-digit {reset ? 'recovery' : 'verification'}{' '}
                code. Check spam if needed.
              </p>
            )}
            {restricted ? (
              <CTA to="/verify-email">Verify email</CTA>
            ) : <form
              aria-busy={busy}
              method="post"
              onSubmit={handleSubmit((v) => send(signup ? 'register' : page, v))}
            >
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
              <Button disabled={isSubmitting || busy || !!blocked}>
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
                  disabled={count > 0 || busy || !!blocked}
                  onClick={() => send(verify ? 'resend' : 'forgot-password', { email: getValues('email') })}
                >
                  Resend code {count > 0 && !blocked ? 'in ' + count + 's' : ''}
                </Button>
              )}
            </form>}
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
      <aside className="authStory">
        <div>
          <ShieldCheck />
          <h2>{signup ? 'Small expenses. Smarter habits.' : 'Your money. Your peace of mind.'}</h2>
          <p>
            {signup
              ? 'Plan your allowance, set money aside for a goal and split the next group dinner.'
              : 'Check what’s safe to spend and see where your allowance went, from the first metro ride to the last chai.'}
          </p>
        </div>
        <Depth>
          <Image
            unoptimized
            src={signup ? '/begin.webp' : '/return.webp'}
            width={1280}
            height={853}
            alt={
              signup
                ? 'A savings bank on college books beside headphones'
                : 'Campus backpack with a travel card and metro map'
            }
          />
        </Depth>
      </aside>
    </main>
  );
}
