'use client';
import Script from 'next/script';
import { useConsent } from '@/components/providers/ConsentProvider';
import { isAnalyticsConfigured, publicEnv } from '@/lib/env';

/** Carrega GA4 somente com Measurement ID válido E consentimento de análise. */
export function AnalyticsLoader() {
  const { consent, ready } = useConsent();
  if (!ready || !consent.analytics || !isAnalyticsConfigured()) return null;
  const id = publicEnv.gaMeasurementId!;
  return (
    <>
      <Script id="ga-consent" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
gtag('consent','default',{analytics_storage:'granted',ad_storage:'${consent.ads ? 'granted' : 'denied'}',ad_user_data:'${consent.ads ? 'granted' : 'denied'}',ad_personalization:'${consent.ads ? 'granted' : 'denied'}'});
gtag('js',new Date());gtag('config','${id}',{anonymize_ip:true,allow_google_signals:false});`}
      </Script>
      <Script id="ga-lib" src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="afterInteractive" />
    </>
  );
}
