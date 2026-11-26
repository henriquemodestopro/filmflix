import { publicEnv } from '@/lib/env';
import { sectionSlug, type Section } from '@/config/routes';
import type { RegionKey } from '@/config/regions';
import type { MediaType } from '@/types/catalog';
import { slugify, titleSlug } from '@/utils/text';

/** Caminhos públicos (localizados) — nunca incluem o segmento interno de idioma. */
export function sectionPath(region: RegionKey, section: Section, ...rest: (string | number)[]): string {
  return '/' + [region, sectionSlug(region, section), ...rest.map(String)].join('/');
}

export function homePath(region: RegionKey): string {
  return `/${region}`;
}

export function titlePath(region: RegionKey, type: MediaType, title: string, id: number): string {
  return sectionPath(region, type === 'movie' ? 'movies' : 'tv', titleSlug(title, id));
}

export function seasonPath(region: RegionKey, title: string, id: number, season: number): string {
  const word = region === 'br' || region === 'pt' ? 'temporada' : 'season';
  return `${titlePath(region, 'tv', title, id)}/${word}-${season}`;
}

export function genrePath(region: RegionKey, name: string, id: number): string {
  return sectionPath(region, 'genres', `${slugify(name)}-${id}`);
}

export function providerPath(region: RegionKey, name: string, id: number): string {
  return sectionPath(region, 'providers', `${slugify(name)}-${id}`);
}

export function articlePath(region: RegionKey, slug: string): string {
  return sectionPath(region, 'blog', slug);
}

export function absoluteUrl(path: string): string {
  return `${publicEnv.siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Monta query string ignorando valores vazios. */
export function withQuery(path: string, params: Record<string, string | number | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `${path}?${s}` : path;
}
