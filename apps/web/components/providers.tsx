'use client';
import { InstallProvider } from './install';
import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { usePathname } from 'next/navigation';
export function theme(value: string) {
  localStorage.setItem('theme', value);
  document.documentElement.classList.toggle(
    'dark',
    value === 'DARK' || (value === 'SYSTEM' && matchMedia('(prefers-color-scheme:dark)').matches),
  );
}
let audio: AudioContext | undefined;
function play(e: MouseEvent) {
  if (
    !e.isTrusted ||
    !(e.target instanceof Element) ||
    !e.target.closest('button:not(:disabled),a,summary') ||
    localStorage.getItem('sounds') !== 'yes' ||
    !window.AudioContext
  )
    return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    o.frequency.setValueAtTime(e.target.closest('a') ? 660 : 490, t);
    o.frequency.exponentialRampToValueAtTime(340, t + 0.06);
    g.gain.setValueAtTime(0.025, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(t + 0.07);
  } catch {
    /* optional */
  }
}
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
      () =>
        new QueryClient({
          defaultOptions: { queries: { retry: false, staleTime: 30000, refetchOnWindowFocus: false } },
        }),
    ),
    [offline, set] = useState(false),
    path = usePathname();
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme:dark)'),
      apply = () => theme(localStorage.getItem('theme') || 'LIGHT'),
      sync = () => set(!navigator.onLine),
      expire = () => {
        client.clear();
        location.replace('/session-expired');
      },
      refresh = (e: PageTransitionEvent) => {
        if (e.persisted) location.reload();
      };
    sync();
    apply();
    mq.addEventListener('change', apply);
    window.addEventListener('click', play);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    window.addEventListener('expired', expire);
    window.addEventListener('pageshow', refresh);
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => {
      mq.removeEventListener('change', apply);
      window.removeEventListener('click', play);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      window.removeEventListener('expired', expire);
      window.removeEventListener('pageshow', refresh);
    };
  }, [client]);
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        {offline && (
          <div role="alert" className="offline">
            Offline · Data may be stale. Changes won’t be queued.
          </div>
        )}
        <div className="site" data-route={path}>
          <InstallProvider>{children}</InstallProvider>
        </div>
      </MotionConfig>
    </QueryClientProvider>
  );
}
