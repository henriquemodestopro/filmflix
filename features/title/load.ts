import 'server-only';
import { cache } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import { enabledRegions, REGIONS, type RegionKey } from '@/config/regions';
import { resolveUiLocale } from '@/lib/i18n';
import { titlePath } from '@/lib/paths';
import type { PageContext } from '@/lib/request-context';
import { getCatalog } from '@/services/catalog';
import type { MediaType, SourceResult, TitleDetails } from '@/types/catalog';
import { parseSlugId, titleSlug } from '@/utils/text';

/** Idioma usado no slug canônico da região (independe do idioma de interface do visitante). */
export function slugLanguage(region: RegionKey): string {
  return resolveUiLocale(region, null);
}

const details = cache((type: MediaType, id: number, region: RegionKey, language: string): Promise<SourceResult<TitleDetails>> =>
  getCatalog().details(type, id, { region: REGIONS[region], language }),
);

export type LoadedTitle =
  | { kind: 'ok'; data: TitleDetails; canonicalPath: string }
  | { kind: 'error' };

/**
 * Carrega o título, valida o slug e redireciona (301) para o slug canônico
 * localizado. 404 real quando o ID não existe.
 */
export async function loadTitle(ctx: PageContext, type: MediaType, slug: string, suffix = ''): Promise<LoadedTitle> {
  const parsed = parseSlugId(decodeURIComponent(slug));
  if (!parsed) notFound();
  const region = ctx.region.key;
  const slugLang = slugLanguage(region);
  const [display, canonicalSrc] = await Promise.all([
    details(type, parsed.id, region, ctx.locale),
    slugLang === ctx.locale ? null : details(type, parsed.id, region, slugLang),
  ]);
  if (!display.ok) {
    if (display.error === 'not_found') notFound();
    return { kind: 'error' };
  }
  const canonicalTitle = canonicalSrc && canonicalSrc.ok ? canonicalSrc.data.title : display.data.title;
  const canonicalPath = titlePath(region, type, canonicalTitle, parsed.id);
  const expectedSlug = titleSlug(canonicalTitle, parsed.id);
  if (slug !== expectedSlug) permanentRedirect(canonicalPath + suffix);
  return { kind: 'ok', data: display.data, canonicalPath };
}

/** Caminhos equivalentes nas demais regiões publicadas (hreflang recíproco). */
export async function alternatePaths(type: MediaType, id: number): Promise<Partial<Record<RegionKey, string>>> {
  const out: Partial<Record<RegionKey, string>> = {};
  await Promise.all(
    enabledRegions().map(async (r) => {
      const d = await details(type, id, r.key, slugLanguage(r.key));
      if (d.ok) out[r.key] = titlePath(r.key, type, d.data.title, id);
    }),
  );
  return out;
}
