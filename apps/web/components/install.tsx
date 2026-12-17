'use client';
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Button } from './ui/button';

type Offer = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> };
const Install = createContext<{ ios: boolean; request?: () => Promise<boolean> } | null>(null);

// The browser can offer installation before the user navigates to Settings.
export function InstallProvider({ children }: { children: ReactNode }) {
  const [offer, save] = useState<Offer>();
  const [installed, hide] = useState(false);
  const [device, setDevice] = useState<{ ios: boolean; standalone: boolean }>();
  useEffect(() => {
    const mode = matchMedia('(display-mode: standalone)');
    const ios =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const sync = () =>
      setDevice({
        ios,
        standalone: mode.matches || ('standalone' in navigator && navigator.standalone === true),
      });
    const capture = (event: Event) => {
      event.preventDefault();
      save(event as Offer);
    };
    const finish = () => {
      hide(true);
      save(undefined);
    };
    sync();
    mode.addEventListener('change', sync);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', finish);
    return () => {
      mode.removeEventListener('change', sync);
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', finish);
    };
  }, []);
  async function request() {
    if (!offer) return false;
    save(undefined);
    try {
      if ((await offer.prompt()).outcome === 'accepted') hide(true);
      return true;
    } catch {
      return false;
    }
  }
  return (
    <Install.Provider
      value={
        !device || installed || device.standalone
          ? null
          : { ios: device.ios, request: offer ? request : undefined }
      }
    >
      {children}
    </Install.Provider>
  );
}

export function InstallApp() {
  const install = useContext(Install);
  const [open, show] = useState(false);
  const id = useId();
  if (!install) return null;
  const { request, ios } = install;
  return (
    <div className="installAction">
      <Button
        type="button"
        variant="outline"
        aria-expanded={request ? undefined : open}
        aria-controls={request ? undefined : id}
        onClick={async () => show(request ? !(await request()) : !open)}
      >
        <Download size={18} aria-hidden="true" /> <span>Install UniSpent</span>
      </Button>
      <p id={id} hidden={!open || !!request} role="status">
        {ios
          ? 'In Safari, tap Share → Add to Home Screen → Add.'
          : 'Open your browser menu and choose Install app or Add to Home Screen if available.'}
      </p>
    </div>
  );
}
