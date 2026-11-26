'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface Consent {
  analytics: boolean;
  ads: boolean;
  decidedAt: string | null;
}

const KEY = 'ff_consent_v1';
const DEFAULT: Consent = { analytics: false, ads: false, decidedAt: null };

interface Value {
  consent: Consent;
  ready: boolean;
  bannerOpen: boolean;
  setConsent: (c: Omit<Consent, 'decidedAt'>) => void;
  openSettings: () => void;
  closeBanner: () => void;
}

const Ctx = createContext<Value | null>(null);

/**
 * Consentimento opt-in (LGPD/GDPR): nada opcional carrega antes da escolha.
 * Para tráfego do EEE/Reino Unido com anúncios personalizados, o Google exige
 * uma CMP certificada (TCF) — ver docs/ADSENSE_SETUP.md.
 */
export function ConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setState] = useState<Consent>(DEFAULT);
  const [ready, setReady] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);

  useEffect(() => {
    let stored: Consent = DEFAULT;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const v = JSON.parse(raw) as Partial<Consent>;
        stored = { analytics: v.analytics === true, ads: v.ads === true, decidedAt: typeof v.decidedAt === 'string' ? v.decidedAt : null };
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do armazenamento local
    setState(stored);
    setBannerOpen(!stored.decidedAt);
    setReady(true);
  }, []);

  const setConsent = useCallback((c: Omit<Consent, 'decidedAt'>) => {
    const next = { ...c, decidedAt: new Date().toISOString() };
    setState(next);
    setBannerOpen(false);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    // Atualiza Consent Mode do Google se já carregado (revogação inclusive)
    window.gtag?.('consent', 'update', {
      analytics_storage: c.analytics ? 'granted' : 'denied',
      ad_storage: c.ads ? 'granted' : 'denied',
      ad_user_data: c.ads ? 'granted' : 'denied',
      ad_personalization: c.ads ? 'granted' : 'denied',
    });
  }, []);

  const value = useMemo(
    () => ({ consent, ready, bannerOpen, setConsent, openSettings: () => setBannerOpen(true), closeBanner: () => setBannerOpen(false) }),
    [consent, ready, bannerOpen, setConsent],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsent(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConsent outside provider');
  return v;
}
