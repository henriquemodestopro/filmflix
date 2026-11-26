/**
 * Regiões da FilmFlix. A chave é o segmento da URL; `apiRegion` é o código ISO 3166-1
 * usado nas APIs (ex.: rota /uk → GB). Apenas regiões `enabled` são publicadas (rotas,
 * sitemap, hreflang). Regiões incompletas ficam desabilitadas e retornam 404.
 */
export const REGION_KEYS = ['br', 'us', 'pt', 'es', 'mx', 'uk', 'fr', 'de', 'ca', 'au', 'it', 'ar'] as const;
export type RegionKey = (typeof REGION_KEYS)[number];

export const LOCALES = ['pt-BR', 'en-US', 'pt-PT', 'es', 'fr', 'de', 'it'] as const;
export type Locale = (typeof LOCALES)[number];

/** Locales com tradução completa de interface. Os demais usam fallback (en-US). */
export const COMPLETE_LOCALES: readonly Locale[] = ['pt-BR', 'en-US'];

export interface RegionConfig {
  key: RegionKey;
  apiRegion: string;
  defaultLocale: Locale;
  /** Idioma enviado ao TMDB (language=) */
  contentLanguage: string;
  currency: string;
  enabled: boolean;
  flag: string;
  name: { 'pt-BR': string; 'en-US': string };
  /** Nome com preposição correta para frases ("no Brasil", "in the US"). */
  nameIn: { 'pt-BR': string; 'en-US': string };
}

export const REGIONS: Record<RegionKey, RegionConfig> = {
  br: { key: 'br', apiRegion: 'BR', defaultLocale: 'pt-BR', contentLanguage: 'pt-BR', currency: 'BRL', enabled: true, flag: '🇧🇷', name: { 'pt-BR': 'Brasil', 'en-US': 'Brazil' }, nameIn: { 'pt-BR': 'no Brasil', 'en-US': 'in Brazil' } },
  us: { key: 'us', apiRegion: 'US', defaultLocale: 'en-US', contentLanguage: 'en-US', currency: 'USD', enabled: true, flag: '🇺🇸', name: { 'pt-BR': 'Estados Unidos', 'en-US': 'United States' }, nameIn: { 'pt-BR': 'nos Estados Unidos', 'en-US': 'in the US' } },
  pt: { key: 'pt', apiRegion: 'PT', defaultLocale: 'pt-PT', contentLanguage: 'pt-PT', currency: 'EUR', enabled: false, flag: '🇵🇹', name: { 'pt-BR': 'Portugal', 'en-US': 'Portugal' }, nameIn: { 'pt-BR': 'em Portugal', 'en-US': 'in Portugal' } },
  es: { key: 'es', apiRegion: 'ES', defaultLocale: 'es', contentLanguage: 'es-ES', currency: 'EUR', enabled: false, flag: '🇪🇸', name: { 'pt-BR': 'Espanha', 'en-US': 'Spain' }, nameIn: { 'pt-BR': 'na Espanha', 'en-US': 'in Spain' } },
  mx: { key: 'mx', apiRegion: 'MX', defaultLocale: 'es', contentLanguage: 'es-MX', currency: 'MXN', enabled: false, flag: '🇲🇽', name: { 'pt-BR': 'México', 'en-US': 'Mexico' }, nameIn: { 'pt-BR': 'no México', 'en-US': 'in Mexico' } },
  uk: { key: 'uk', apiRegion: 'GB', defaultLocale: 'en-US', contentLanguage: 'en-GB', currency: 'GBP', enabled: false, flag: '🇬🇧', name: { 'pt-BR': 'Reino Unido', 'en-US': 'United Kingdom' }, nameIn: { 'pt-BR': 'no Reino Unido', 'en-US': 'in the UK' } },
  fr: { key: 'fr', apiRegion: 'FR', defaultLocale: 'fr', contentLanguage: 'fr-FR', currency: 'EUR', enabled: false, flag: '🇫🇷', name: { 'pt-BR': 'França', 'en-US': 'France' }, nameIn: { 'pt-BR': 'na França', 'en-US': 'in France' } },
  de: { key: 'de', apiRegion: 'DE', defaultLocale: 'de', contentLanguage: 'de-DE', currency: 'EUR', enabled: false, flag: '🇩🇪', name: { 'pt-BR': 'Alemanha', 'en-US': 'Germany' }, nameIn: { 'pt-BR': 'na Alemanha', 'en-US': 'in Germany' } },
  ca: { key: 'ca', apiRegion: 'CA', defaultLocale: 'en-US', contentLanguage: 'en-CA', currency: 'CAD', enabled: false, flag: '🇨🇦', name: { 'pt-BR': 'Canadá', 'en-US': 'Canada' }, nameIn: { 'pt-BR': 'no Canadá', 'en-US': 'in Canada' } },
  au: { key: 'au', apiRegion: 'AU', defaultLocale: 'en-US', contentLanguage: 'en-AU', currency: 'AUD', enabled: false, flag: '🇦🇺', name: { 'pt-BR': 'Austrália', 'en-US': 'Australia' }, nameIn: { 'pt-BR': 'na Austrália', 'en-US': 'in Australia' } },
  it: { key: 'it', apiRegion: 'IT', defaultLocale: 'it', contentLanguage: 'it-IT', currency: 'EUR', enabled: false, flag: '🇮🇹', name: { 'pt-BR': 'Itália', 'en-US': 'Italy' }, nameIn: { 'pt-BR': 'na Itália', 'en-US': 'in Italy' } },
  ar: { key: 'ar', apiRegion: 'AR', defaultLocale: 'es', contentLanguage: 'es-AR', currency: 'ARS', enabled: false, flag: '🇦🇷', name: { 'pt-BR': 'Argentina', 'en-US': 'Argentina' }, nameIn: { 'pt-BR': 'na Argentina', 'en-US': 'in Argentina' } },
};

export const DEFAULT_REGION: RegionKey = 'br';

export function isRegionKey(value: string): value is RegionKey {
  return (REGION_KEYS as readonly string[]).includes(value);
}

export function enabledRegions(): RegionConfig[] {
  return REGION_KEYS.map((k) => REGIONS[k]).filter((r) => r.enabled);
}

export function getRegion(key: string): RegionConfig | null {
  if (!isRegionKey(key)) return null;
  const r = REGIONS[key];
  return r.enabled ? r : null;
}

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Atributo hreflang (BCP 47) de uma região publicada, ex.: pt-BR, en-US. */
export function hreflangFor(region: RegionConfig): string {
  const lang = region.defaultLocale.split('-')[0];
  return `${lang}-${region.apiRegion}`;
}

/** Região com preposição para textos: "no Brasil" / "in Brazil". */
export function regionIn(region: RegionConfig, locale: string): string {
  return region.nameIn[locale === 'pt-BR' ? 'pt-BR' : 'en-US'];
}
