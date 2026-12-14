import 'server-only';
import type { Metadata } from 'next';
import { enabledRegions, hreflangFor, type RegionConfig, type RegionKey } from '@/config/regions';
import { publicEnv } from '@/lib/env';
import { isDemoMode } from '@/lib/env.server';
import { absoluteUrl } from '@/lib/paths';
import { truncate } from '@/utils/text';

export interface BuildMetaInput {
  title: string;
  description: string;
  /** Caminho canônico público desta região */
  path: string;
  region: RegionConfig;
  /** Equivalentes publicados em outras regiões (para hreflang recíproco). Função recebe a região. */
  alternates?: (region: RegionKey) => string | null;
  image?: string | null;
  type?: 'website' | 'article' | 'video.movie' | 'video.tv_show';
  noindex?: boolean;
  nofollow?: boolean;
  /** Título já inclui a marca? */
  absoluteTitle?: boolean;
}

/** Metadados padronizados: canonical autorreferente, hreflang recíproco, OG e Twitter. */
export function buildMetadata(i: BuildMetaInput): Metadata {
  const canonical = absoluteUrl(i.path);
  const languages: Record<string, string> = {};
  if (i.alternates) {
    for (const r of enabledRegions()) {
      const p = i.alternates(r.key);
      if (p) languages[hreflangFor(r)] = absoluteUrl(p);
    }
    // x-default → versão BR (mercado principal); cai para a US se não houver equivalente BR.
    const xd = i.alternates('br') ?? i.alternates('us');
    if (xd && Object.keys(languages).length > 1) languages['x-default'] = absoluteUrl(xd);
  }
  const demo = isDemoMode();
  const index = !demo && !i.noindex;
  const description = truncate(i.description, 160);
  const ogType = i.type === 'video.movie' || i.type === 'video.tv_show' ? i.type : i.type === 'article' ? 'article' : 'website';
  return {
    title: i.absoluteTitle ? { absolute: i.title } : i.title,
    description,
    alternates: { canonical, languages: Object.keys(languages).length > 1 ? languages : undefined },
    robots: { index, follow: !i.nofollow, googleBot: { index, follow: !i.nofollow, 'max-image-preview': 'large' } },
    openGraph: {
      title: i.title,
      description,
      url: canonical,
      siteName: publicEnv.siteName,
      locale: hreflangFor(i.region).replace('-', '_'),
      type: ogType as 'website',
      images: i.image ? [{ url: i.image }] : [{ url: absoluteUrl('/brand/og-default.png'), width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: i.title,
      description,
      images: i.image ? [i.image] : [absoluteUrl('/brand/og-default.png')],
    },
  };
}

/** Acrescenta " | Marca" só se o título final couber em `max` caracteres. */
export function fitTitle(title: string, brand: string, max = 60): string {
  const t = title.trim();
  if (t.endsWith(`| ${brand}`)) return t;
  const full = `${t} | ${brand}`;
  return full.length <= max ? full : t;
}

/** Insere o número da página antes da marca: "Filmes … — 2 | FilmFlix". */
export function withPage(title: string, page: number): string {
  if (page <= 1) return title;
  const i = title.lastIndexOf(' | ');
  return i > 0 ? `${title.slice(0, i)} — ${page}${title.slice(i)}` : `${title} — ${page}`;
}

/** Templates de título "Onde assistir" (sobrescrevíveis via seo_metadata). */
export function whereToWatchTitle(locale: string, title: string, year: number | null, max = 60): string {
  const y = year ? ` (${year})` : '';
  const pt = locale.startsWith('pt');
  // Do mais completo ao mais curto: o Google corta títulos acima de ~60 caracteres.
  const options = pt
    ? [`Onde assistir ${title}${y} online? | FilmFlix`, `Onde assistir ${title}${y} | FilmFlix`, `Onde assistir ${title}${y}`, `Onde assistir ${title}`]
    : [`Where to watch ${title}${y} online | FilmFlix`, `Where to watch ${title}${y} | FilmFlix`, `Where to watch ${title}${y}`, `Where to watch ${title}`];
  return options.find((o) => o.length <= max) ?? options[options.length - 1]!;
}
