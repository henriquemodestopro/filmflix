import { publicEnv } from '@/lib/env';
import { absoluteUrl } from '@/lib/paths';
import { tmdbImage } from '@/lib/images';
import type { TitleDetails } from '@/types/catalog';
import type { StreamingOffer } from '@/types/streaming';

export function breadcrumbJsonLd(items: { name: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absoluteUrl(c.href) })),
  };
}

/** Lista de títulos exibida numa página de listagem (ItemList com URLs das páginas de título). */
export function itemListJsonLd(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    numberOfItems: items.length,
    itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(x.url), name: x.name })),
  };
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: publicEnv.siteName,
    url: publicEnv.siteUrl,
    logo: absoluteUrl('/brand/filmflix-icon-512.png'),
  };
}

export function websiteJsonLd(regionHome: string, searchPath: string, lang: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: publicEnv.siteName,
    url: absoluteUrl(regionHome),
    inLanguage: lang,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${absoluteUrl(searchPath)}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

const WATCH_CATEGORY: Record<string, string> = { subscription: 'subscription', free: 'free', ads: 'free', rent: 'rental', buy: 'purchase' };

/**
 * WatchAction somente para ofertas com link DIRETO e oficial da plataforma
 * (links agregadores não são "assistir" e não entram).
 */
export function watchActions(offers: StreamingOffer[], apiRegion: string) {
  const seen = new Set<string>();
  return offers
    .filter((o) => o.urlKind === 'direct' && o.url && /^https:\/\//.test(o.url))
    .filter((o) => (seen.has(o.url!) ? false : (seen.add(o.url!), true)))
    .slice(0, 10)
    .map((o) => ({
      '@type': 'WatchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: o.url,
        actionPlatform: ['http://schema.org/DesktopWebPlatform', 'http://schema.org/MobileWebPlatform'],
      },
      expectsAcceptanceOf: {
        '@type': 'Offer',
        category: WATCH_CATEGORY[o.monetization] ?? 'subscription',
        eligibleRegion: { '@type': 'Country', name: apiRegion },
        seller: { '@type': 'Organization', name: o.providerName },
      },
    }));
}

/** Movie / TVSeries. Só inclui campos que existem — nada inventado. */
export function titleJsonLd(d: TitleDetails, url: string, lang: string, opts: { offers?: StreamingOffer[]; apiRegion?: string } = {}) {
  const image = tmdbImage(d.posterPath, 'w500');
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': d.mediaType === 'movie' ? 'Movie' : 'TVSeries',
    name: d.title,
    url: absoluteUrl(url),
    inLanguage: lang,
  };
  if (d.originalTitle && d.originalTitle !== d.title) base.alternateName = d.originalTitle;
  if (d.overview) base.description = d.overview;
  if (image && !image.startsWith('/')) base.image = image;
  if (d.genres.length) base.genre = d.genres.map((g) => g.name);
  if (d.mediaType === 'movie' && d.releaseDate) base.datePublished = d.releaseDate;
  if (d.mediaType === 'tv' && d.firstAirDate) base.startDate = d.firstAirDate;
  if (d.directors.length) base.director = d.directors.map((name) => ({ '@type': 'Person', name }));
  if (d.creators.length) base.creator = d.creators.map((name) => ({ '@type': 'Person', name }));
  if (d.cast.length) base.actor = d.cast.slice(0, 6).map((c) => ({ '@type': 'Person', name: c.name }));
  if (d.runtime && d.mediaType === 'movie') base.duration = `PT${d.runtime}M`;
  if (d.mediaType === 'tv' && d.numberOfSeasons) base.numberOfSeasons = d.numberOfSeasons;
  if (d.countries.length) base.countryOfOrigin = d.countries.map((c) => ({ '@type': 'Country', name: c.name }));
  if (d.trailer) {
    base.trailer = {
      '@type': 'VideoObject',
      name: d.trailer.name,
      embedUrl: `https://www.youtube-nocookie.com/embed/${d.trailer.key}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${d.trailer.key}/hqdefault.jpg`,
      ...(d.releaseDate ? { uploadDate: d.releaseDate } : {}),
    };
  }
  if (d.certification) base.contentRating = d.certification;
  const actions = opts.offers && opts.apiRegion ? watchActions(opts.offers, opts.apiRegion) : [];
  if (actions.length) base.potentialAction = actions;
  // aggregateRating da TMDB omitido de propósito: notas de terceiros em schema podem
  // violar diretrizes de dados estruturados de avaliações (self-serving/terceiros).
  return base;
}

/** Página de autor (ProfilePage + Person). `sameAs` só com perfis reais configurados. */
export function authorJsonLd(a: { name: string; url: string; image?: string; sameAs?: string[]; description?: string; lang: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: absoluteUrl(a.url),
    inLanguage: a.lang,
    mainEntity: {
      '@type': 'Person',
      name: a.name,
      url: absoluteUrl(a.url),
      ...(a.image ? { image: a.image } : {}),
      ...(a.description ? { description: a.description } : {}),
      ...(a.sameAs?.length ? { sameAs: a.sameAs } : {}),
    },
  };
}

export function articleJsonLd(a: {
  title: string; description: string; url: string; image?: string | null; datePublished: string; dateModified: string; author: string; lang: string;
  authorUrl?: string; authorSameAs?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title.slice(0, 110),
    description: a.description,
    mainEntityOfPage: absoluteUrl(a.url),
    ...(a.image ? { image: [a.image] } : {}),
    datePublished: a.datePublished,
    dateModified: a.dateModified,
    author: {
      '@type': 'Person',
      name: a.author,
      ...(a.authorUrl ? { url: absoluteUrl(a.authorUrl) } : {}),
      ...(a.authorSameAs?.length ? { sameAs: a.authorSameAs } : {}),
    },
    publisher: { '@type': 'Organization', name: publicEnv.siteName, logo: { '@type': 'ImageObject', url: absoluteUrl('/brand/filmflix-icon-512.png') } },
    inLanguage: a.lang,
  };
}
