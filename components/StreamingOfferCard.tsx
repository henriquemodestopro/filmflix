'use client';
import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '@/components/providers/I18nProvider';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { reportOutboundClick } from '@/lib/analytics';
import type { StreamingOffer } from '@/types/streaming';
import { formatPrice } from '@/utils/format';

/**
 * Oferta individual. Mostra apenas campos fornecidos pela fonte.
 *  - Link direto oficial → "Assistir na plataforma"
 *  - Link de afiliado autorizado → idem, com rel="sponsored" e rótulo "Patrocinado"
 *  - Sem link direto → aviso; o link agregador fica no rodapé da seção ("Consultar disponibilidade")
 */
export function StreamingOfferCard({
  offer,
  affiliateUrl,
  aggregatorUrl,
  titleId,
  titleType,
}: {
  offer: StreamingOffer;
  affiliateUrl: string | null;
  aggregatorUrl: string | null;
  titleId: number;
  titleType: 'movie' | 'tv';
}) {
  const { t, locale, region } = useI18n();
  const logo = tmdbImage(offer.providerLogo, 'w92');
  const price = formatPrice(offer.price, offer.currency, locale);
  const href = offer.urlKind === 'direct' && offer.url ? offer.url : affiliateUrl;
  const sponsored = !(offer.urlKind === 'direct' && offer.url) && Boolean(affiliateUrl);

  return (
    <div className="flex h-full items-center gap-3 rounded-xl border border-line bg-card p-3">
      {logo ? (
        <Image src={logo} alt={offer.providerName} width={48} height={48} unoptimized={skipOptimization(logo)} className="size-12 shrink-0 rounded-lg" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-bg-2 text-sm font-bold" aria-hidden>{offer.providerName.slice(0, 2)}</span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{offer.providerName}</p>
        <p className="text-xs text-muted">
          {t(`filters.monetizations.${offer.monetization}`)}
          {price && <> · {price}</>}
          {offer.quality && <> · {offer.quality}</>}
        </p>
        {(offer.audioLanguages?.length || offer.subtitleLanguages?.length) ? (
          <p className="truncate text-xs text-muted">
            {offer.audioLanguages?.join(', ')}
            {offer.subtitleLanguages?.length ? ` · CC: ${offer.subtitleLanguages.join(', ')}` : ''}
          </p>
        ) : null}
        {sponsored && <p className="text-[10px] font-semibold uppercase tracking-wide text-yellow-300">{t('common.sponsored')}</p>}
      </div>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel={sponsored ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
          className="btn btn-primary shrink-0 px-3 text-xs"
          onClick={() => reportOutboundClick({ provider: offer.providerName, titleId, titleType, region, kind: offer.monetization, sponsored })}
        >
          {t('offers.watchOn')} <ExternalLink className="size-3.5" aria-hidden />
        </a>
      ) : (
        <span className="sr-only">{aggregatorUrl ? t('offers.noDirectLink') : ''}</span>
      )}
    </div>
  );
}
