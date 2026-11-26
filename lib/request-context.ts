import 'server-only';
import { notFound } from 'next/navigation';
import { getRegion, type Locale, type RegionConfig } from '@/config/regions';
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
  return {
    region,
    locale: p.lang,
    t: getTranslator(p.lang),
    catalog: { region, language: p.lang },
  };
}
