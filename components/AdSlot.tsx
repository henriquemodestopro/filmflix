'use client';
import { useEffect, useRef } from 'react';
import Script from 'next/script';
import { useConsent } from '@/components/providers/ConsentProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { isAdsConfigured, publicEnv } from '@/lib/env';

export type AdPlacement = 'below-hero' | 'between-sections' | 'sidebar' | 'detail' | 'article';

/** Dimensões mínimas reservadas por posição (evita CLS). */
const RESERVED: Record<AdPlacement, string> = {
  'below-hero': 'min-h-[100px] md:min-h-[90px]',
  'between-sections': 'min-h-[250px] md:min-h-[90px]',
  sidebar: 'min-h-[600px] w-[300px]',
  detail: 'min-h-[250px]',
  article: 'min-h-[250px]',
};

interface Props {
  placement: AdPlacement;
  /** ID do bloco de anúncio AdSense (data-ad-slot) configurado no painel */
  slotId?: string;
  /** Controle por página/região/dispositivo vindo do servidor (tabela advertisements) */
  enabled?: boolean;
  device?: 'all' | 'mobile' | 'desktop';
  className?: string;
}

/**
 * Espaço publicitário responsivo e identificado. Não renderiza NADA (nem espaço)
 * quando anúncios estão desligados — padrão até aprovação/licença comercial.
 * Requer consentimento de publicidade; sem ele, nenhum script de anúncios é carregado.
 */
export function AdSlot({ placement, slotId, enabled = true, device = 'all', className = '' }: Props) {
  const { consent, ready } = useConsent();
  const { t } = useI18n();
  const pushed = useRef(false);
  const active = enabled && isAdsConfigured() && ready && consent.ads && Boolean(slotId);

  useEffect(() => {
    if (!active || pushed.current) return;
    pushed.current = true;
    try {
      (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle = (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle || [];
      (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle.push({});
    } catch {
      /* bloqueador de anúncios */
    }
  }, [active]);

  if (!active) return null;
  const deviceClass = device === 'mobile' ? 'md:hidden' : device === 'desktop' ? 'hidden md:block' : '';
  return (
    <aside aria-label={t('ads.label')} className={`mx-auto my-6 w-full ${deviceClass} ${className}`}>
      <p className="mb-1 text-center text-[10px] uppercase tracking-widest text-muted">{t('ads.label')}</p>
      <div className={`flex items-center justify-center overflow-hidden rounded-lg bg-bg-2 ${RESERVED[placement]}`}>
        <Script
          id="adsense-lib"
          strategy="lazyOnload"
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publicEnv.adsenseClientId!)}`}
        />
        <ins
          className="adsbygoogle block w-full"
          style={{ display: 'block' }}
          data-ad-client={publicEnv.adsenseClientId}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
