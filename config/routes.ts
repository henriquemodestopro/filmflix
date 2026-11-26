import { REGIONS, type Locale, type RegionKey } from './regions';

/**
 * Seções internas (nomes de pastas em app/[region]) e seus slugs localizados.
 * O proxy reescreve /br/filmes → /br/movies (interno) e redireciona 301 o slug
 * não-canônico (ex.: /br/movies → /br/filmes) para evitar conteúdo duplicado.
 */
export const SECTIONS = [
  'movies', 'tv', 'new', 'popular', 'genres', 'providers', 'free', 'blog', 'search',
  'my-list', 'favorites', 'login', 'account', 'about', 'contact', 'privacy', 'terms',
  'cookies', 'editorial', 'advertising', 'affiliates', 'copyright', 'credits', 'corrections', 'top-10', 'authors',
] as const;
export type Section = (typeof SECTIONS)[number];

type SlugMap = Record<Section, string>;

const EN: SlugMap = {
  movies: 'movies', tv: 'tv-shows', new: 'new-releases', popular: 'popular', genres: 'genres',
  providers: 'streaming-services', free: 'free', blog: 'blog', search: 'search', 'my-list': 'my-list',
  favorites: 'favorites', login: 'login', account: 'account', about: 'about', contact: 'contact',
  privacy: 'privacy', terms: 'terms', cookies: 'cookies', editorial: 'editorial-policy',
  advertising: 'advertising', affiliates: 'affiliates', copyright: 'copyright', credits: 'credits',
  corrections: 'corrections', 'top-10': 'top-10', authors: 'authors',
};

const PT: SlugMap = {
  movies: 'filmes', tv: 'series', new: 'lancamentos', popular: 'populares', genres: 'generos',
  providers: 'plataformas', free: 'gratuitos', blog: 'blog', search: 'busca', 'my-list': 'minha-lista',
  favorites: 'favoritos', login: 'entrar', account: 'conta', about: 'sobre', contact: 'contato',
  privacy: 'privacidade', terms: 'termos', cookies: 'cookies', editorial: 'politica-editorial',
  advertising: 'publicidade', affiliates: 'afiliados', copyright: 'direitos-autorais', credits: 'creditos',
  corrections: 'correcoes', 'top-10': 'top-10', authors: 'autores',
};

/** Slugs por idioma da URL. Idiomas sem tradução usam inglês até serem completados. */
const SLUGS: Partial<Record<Locale, SlugMap>> = { 'pt-BR': PT, 'pt-PT': PT, 'en-US': EN };

export function slugMapForRegion(region: RegionKey): SlugMap {
  return SLUGS[REGIONS[region].defaultLocale] ?? EN;
}

export function sectionSlug(region: RegionKey, section: Section): string {
  return slugMapForRegion(region)[section];
}

/** Resolve slug público → seção interna para a região. */
export function sectionFromSlug(region: RegionKey, slug: string): Section | null {
  const map = slugMapForRegion(region);
  return (Object.keys(map) as Section[]).find((s) => map[s] === slug) ?? null;
}

export function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value);
}
