import { publicEnv } from '@/lib/env';
import { absoluteUrl } from '@/lib/paths';
import { tmdbImage } from '@/lib/images';
import type { TitleDetails } from '@/types/catalog';

export function breadcrumbJsonLd(items: { name: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absoluteUrl(c.href) })),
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

/** Movie / TVSeries. Só inclui campos que existem — nada inventado. */
export function titleJsonLd(d: TitleDetails, url: string, lang: string) {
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
  // aggregateRating da TMDB omitido de propósito: notas de terceiros em schema podem
  // violar diretrizes de dados estruturados de avaliações (self-serving/terceiros).
  return base;
}

export function articleJsonLd(a: { title: string; description: string; url: string; image?: string | null; datePublished: string; dateModified: string; author: string; lang: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title.slice(0, 110),
    description: a.description,
    mainEntityOfPage: absoluteUrl(a.url),
    ...(a.image ? { image: [a.image] } : {}),
    datePublished: a.datePublished,
    dateModified: a.dateModified,
    author: { '@type': 'Person', name: a.author },
    publisher: { '@type': 'Organization', name: publicEnv.siteName, logo: { '@type': 'ImageObject', url: absoluteUrl('/brand/filmflix-icon-512.png') } },
    inLanguage: a.lang,
  };
}
