'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useConsent } from '@/components/providers/ConsentProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { sectionPath } from '@/lib/paths';

export function CookieConsent() {
  const { bannerOpen, consent, setConsent, ready } = useConsent();
  const { t, region } = useI18n();
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(consent.analytics);
  const [ads, setAds] = useState(consent.ads);

  if (!ready || !bannerOpen) return null;
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="consent-title" className="fixed inset-x-0 bottom-0 z-[60] p-3 md:p-5 pb-[calc(env(safe-area-inset-bottom)+5rem)] md:pb-5">
      <div className="mx-auto max-w-3xl rounded-xl border border-line bg-bg-2/95 p-5 shadow-2xl backdrop-blur">
        <h2 id="consent-title" className="text-base font-bold">{t('consent.title')}</h2>
        <p className="mt-2 text-sm text-muted">
          {t('consent.body')}{' '}
          <Link className="underline" href={sectionPath(region, 'cookies')}>{t('footer.cookies')}</Link>
        </p>
        {custom && (
          <fieldset className="mt-4 space-y-2 text-sm">
            <label className="flex items-center gap-3 opacity-70">
              <input type="checkbox" checked disabled className="size-4 accent-[var(--color-accent)]" /> {t('consent.necessary')}
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="size-4 accent-[var(--color-accent)]" /> {t('consent.analytics')}
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" checked={ads} onChange={(e) => setAds(e.target.checked)} className="size-4 accent-[var(--color-accent)]" /> {t('consent.ads')}
            </label>
          </fieldset>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setConsent({ analytics: false, ads: false })}>{t('consent.rejectAll')}</button>
          {custom ? (
            <button type="button" className="btn btn-ghost" onClick={() => setConsent({ analytics, ads })}>{t('consent.save')}</button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => setCustom(true)}>{t('consent.customize')}</button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setConsent({ analytics: true, ads: true })}>{t('consent.acceptAll')}</button>
        </div>
      </div>
    </div>
  );
}
