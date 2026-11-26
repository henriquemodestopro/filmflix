'use client';
import { useId, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { StreamingOfferCard } from '@/components/StreamingOfferCard';
import type { Monetization } from '@/types/catalog';
import type { OffersResult } from '@/types/streaming';
import { formatDateTime } from '@/utils/format';
import { ExternalLink, Info } from 'lucide-react';

type Tab = 'all' | Monetization;
const TABS: Tab[] = ['all', 'subscription', 'free', 'ads', 'rent', 'buy'];

export interface AffiliateHint {
  providerName: string;
  url: string;
}

/**
 * Seção "Onde assistir": abas por modalidade, distinção entre "sem ofertas" e
 * "falha da fonte", fonte e data de atualização sempre visíveis.
 */
export function WhereToWatch({
  result,
  title,
  titleId,
  titleType,
  affiliates = [],
}: {
  result: OffersResult;
  title: string;
  titleId: number;
  titleType: 'movie' | 'tv';
  affiliates?: AffiliateHint[];
}) {
  const { t, locale, region } = useI18n();
  const [tab, setTab] = useState<Tab>('all');
  const id = useId();
  const counts = Object.fromEntries(TABS.map((k) => [k, k === 'all' ? result.offers.length : result.offers.filter((o) => o.monetization === k).length])) as Record<Tab, number>;
  const visible = tab === 'all' ? result.offers : result.offers.filter((o) => o.monetization === tab);

  return (
    <section id="onde-assistir" aria-labelledby={`${id}-h`} className="scroll-mt-24 rounded-2xl border border-line bg-bg-2 p-4 md:p-6">
      <h2 id={`${id}-h`} className="text-2xl font-bold">{t('offers.title', { title })}</h2>

      {result.status === 'error' ? (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-900/60 bg-red-950/30 p-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-accent-hover" aria-hidden /> {t('offers.error')}
        </p>
      ) : result.status === 'not_configured' ? (
        <p className="mt-4 text-sm text-muted">{t('offers.notConfigured')}</p>
      ) : (
        <>
          <div role="tablist" aria-label={t('offers.title', { title })} className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {TABS.map((k) => (
              <button
                key={k}
                role="tab"
                type="button"
                id={`${id}-tab-${k}`}
                aria-selected={tab === k}
                aria-controls={`${id}-panel`}
                tabIndex={tab === k ? 0 : -1}
                onClick={() => setTab(k)}
                onKeyDown={(e) => {
                  const i = TABS.indexOf(tab);
                  if (e.key === 'ArrowRight') setTab(TABS[(i + 1) % TABS.length]!);
                  if (e.key === 'ArrowLeft') setTab(TABS[(i - 1 + TABS.length) % TABS.length]!);
                }}
                className="chip shrink-0"
                data-active={tab === k}
              >
                {t(`offers.tabs.${k}`)} <span className="text-xs opacity-70">({counts[k]})</span>
              </button>
            ))}
          </div>
          <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} className="mt-4">
            {result.offers.length === 0 ? (
              <p className="text-sm text-muted">{t('offers.empty')}</p>
            ) : visible.length === 0 ? (
              <p className="text-sm text-muted">{t('offers.emptyTab')}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((o) => {
                  const aff = affiliates.find((a) => a.providerName.toLowerCase() === o.providerName.toLowerCase());
                  return (
                    <li key={`${o.providerId}-${o.monetization}`}>
                      <StreamingOfferCard offer={o} affiliateUrl={aff?.url ?? null} aggregatorUrl={result.aggregatorUrl} titleId={titleId} titleType={titleType} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {result.aggregatorUrl && (
            <a
              href={result.aggregatorUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="btn btn-ghost mt-4"
            >
              {t('offers.checkAvailability')} <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
        </>
      )}

      <div className="mt-5 space-y-1 border-t border-line pt-4 text-xs text-muted">
        {result.source === 'demo' && <p className="font-semibold text-yellow-300">{t('offers.demo')}</p>}
        <p>{t('offers.disclaimer')}</p>
        <p>{t('offers.updated', { date: formatDateTime(result.fetchedAt, locale) ?? '—' })} · {region.toUpperCase()}</p>
        {result.attribution && (
          <p>
            {t('offers.dataBy')}{' '}
            {result.attribution === 'JustWatch' ? (
              <a href="https://www.justwatch.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">JustWatch</a>
            ) : (
              result.attribution
            )}
            {result.source === 'tmdb' && ' (via TMDB)'}
          </p>
        )}
      </div>
    </section>
  );
}
