import 'server-only';
import { notFound } from 'next/navigation';
import { getRegion, regionIn, type Locale, type RegionConfig } from '@/config/regions';
import { getTranslator, isUiLocale, type TranslateFn } from '@/lib/i18n';
import type { CatalogContext } from '@/types/catalog';

export interface PageContext {
  region: RegionConfig;
  locale: Locale;
  t: TranslateFn;
  catalog: CatalogContext;
}

/**
 * Resolve região (URL) e idioma de interface (segmento interno [lang]).
 * O catálogo usa o idioma da interface para textos e a região para ofertas.
 */
export async function resolvePageContext(params: Promise<{ region: string; lang: string }>): Promise<PageContext> {
  const p = await params;
  const region = getRegion(p.region);
  if (!region || !isUiLocale(p.lang)) notFound();
  const base = getTranslator(p.lang);
  // {region} nos textos já vem com a preposição certa ("no Brasil", "in the US").
  const where = regionIn(region, p.lang);
  return {
    region,
    locale: p.lang,
    t: (key, vars) => base(key, { region: where, ...vars }),
    catalog: { region, language: p.lang },
  };
}
