import 'server-only';
import type { HeroItem } from '@/components/HeroCarousel';
import { getCatalog } from '@/services/catalog';
import { getStreamingService } from '@/services/streaming';
import { titlePath } from '@/lib/paths';
import type { CatalogContext, TitleSummary } from '@/types/catalog';
import { formatRuntime } from '@/utils/format';

/** Monta até 5 destaques do hero com detalhes reais e plataformas da região. */
export async function buildHeroItems(candidates: TitleSummary[], ctx: CatalogContext, locale: string): Promise<HeroItem[]> {
  const catalog = getCatalog();
  const streaming = getStreamingService();
  const picks = candidates.filter((c) => c.backdropPath && c.overview).slice(0, 5);
  const items = await Promise.all(
    picks.map(async (c): Promise<HeroItem> => {
      const [d, offers] = await Promise.all([
        catalog.details(c.mediaType, c.id, ctx),
        streaming.getOffers({ mediaType: c.mediaType, tmdbId: c.id, apiRegion: ctx.region.apiRegion, currency: ctx.region.currency }),
      ]);
      const det = d.ok ? d.data : null;
      const providers = [...new Set(offers.offers.filter((o) => o.monetization !== 'buy' && o.monetization !== 'rent').map((o) => o.providerName))];
      return {
        id: c.id,
        type: c.mediaType,
        title: c.title,
        year: c.year,
        rating: c.rating,
        ratingSource: c.ratingSource,
        runtimeLabel: formatRuntime(det?.runtime ?? null, locale),
        genres: det?.genres.map((g) => g.name) ?? [],
        certification: det?.certification ?? null,
        overview: c.overview,
        backdropPath: c.backdropPath,
        posterPath: c.posterPath,
        providers,
        trailerKey: det?.trailer?.key ?? null,
        href: titlePath(ctx.region.key, c.mediaType, c.title, c.id),
      };
    }),
  );
  return items;
}
