'use client';
import Script from 'next/script';
import { useConsent } from '@/components/providers/ConsentProvider';
import { isAnalyticsConfigured, isGtmConfigured, publicEnv } from '@/lib/env';

/**
 * Carrega Google Tag Manager e/ou GA4 somente após o consentimento de análise (LGPD/GDPR).
 * O Consent Mode é definido ANTES de qualquer tag e atualizado se o visitante mudar de ideia.
 */
export function AnalyticsLoader() {
  const { consent, ready } = useConsent();
  const gtm = isGtmConfigured();
  const ga = isAnalyticsConfigured();
  if (!ready || !consent.analytics || (!gtm && !ga)) return null;
  const ads = consent.ads ? 'granted' : 'denied';
  return (
    <>
      <Script id="ga-consent" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
gtag('consent','default',{analytics_storage:'granted',ad_storage:'${ads}',ad_user_data:'${ads}',ad_personalization:'${ads}'});
gtag('js',new Date());${ga ? `gtag('config','${publicEnv.gaMeasurementId}',{anonymize_ip:true,allow_google_signals:false});` : ''}${gtm ? `window.__ffGtm=true;dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});` : ''}`}
      </Script>
      {gtm && <Script id="gtm-lib" src={`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(publicEnv.gtmId!)}`} strategy="afterInteractive" />}
      {ga && <Script id="ga-lib" src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(publicEnv.gaMeasurementId!)}`} strategy="afterInteractive" />}
    </>
  );
}
