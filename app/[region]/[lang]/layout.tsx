import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '../../globals.css';
import { enabledRegions } from '@/config/regions';
import { bebas, jakarta } from '@/lib/fonts';
import { getMessages, UI_LOCALES } from '@/lib/i18n';
import { publicEnv } from '@/lib/env';
import { catalogSource } from '@/lib/env.server';
import { resolvePageContext } from '@/lib/request-context';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { UserListsProvider } from '@/components/providers/UserListsProvider';
import { ConsentProvider } from '@/components/providers/ConsentProvider';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileNavigation } from '@/components/MobileNavigation';
import { CookieConsent } from '@/components/CookieConsent';
import { AnalyticsLoader } from '@/components/AnalyticsLoader';
import { DemoBanner } from '@/components/DemoBanner';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { JsonLd } from '@/components/JsonLd';
import { organizationJsonLd } from '@/lib/seo/jsonld';

export function generateStaticParams() {
  return enabledRegions().flatMap((r) => UI_LOCALES.map((lang) => ({ region: r.key, lang })));
}

export async function generateMetadata({ params }: { params: Promise<{ region: string; lang: string }> }): Promise<Metadata> {
  const { t } = await resolvePageContext(params);
  return {
    metadataBase: new URL(publicEnv.siteUrl),
    title: { default: `${publicEnv.siteName} — ${t('meta.slogan')}`, template: `%s | ${publicEnv.siteName}` },
    description: t('meta.description'),
    applicationName: publicEnv.siteName,
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
        { url: '/brand/filmflix-icon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/brand/filmflix-icon-192.png', sizes: '192x192', type: 'image/png' },
      ],
      apple: '/brand/apple-touch-icon.png',
    },
    appleWebApp: { capable: true, title: publicEnv.siteName, statusBarStyle: 'black-translucent' },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: '#09090B',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RegionLayout({ children, params }: { children: ReactNode; params: Promise<{ region: string; lang: string }> }) {
  const { region, locale, t } = await resolvePageContext(params);
  const source = catalogSource();
  return (
    <html lang={locale} data-region={region.key} className={`${jakarta.variable} ${bebas.variable}`}>
      <body className="min-h-dvh">
        <I18nProvider locale={locale} region={region.key} messages={getMessages(locale)}>
          <ConsentProvider>
            <UserListsProvider>
              {source !== 'tmdb' && <DemoBanner text={t(source === 'omdb' ? 'demo.omdbBanner' : 'demo.banner')} />}
              <Header />
              <main id="main" tabIndex={-1} className="outline-none">
                {children}
              </main>
              <Footer region={region.key} t={t} />
              <MobileNavigation />
              <CookieConsent />
              <AnalyticsLoader />
              <ServiceWorkerRegister />
            </UserListsProvider>
          </ConsentProvider>
        </I18nProvider>
        <JsonLd data={organizationJsonLd()} />
      </body>
    </html>
  );
}
