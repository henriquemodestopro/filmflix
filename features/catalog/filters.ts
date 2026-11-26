import { z } from 'zod';
import { MONETIZATIONS, SORTS, type DiscoverFilters, type Monetization, type SortOption } from '@/types/catalog';

export const DEFAULT_FILTERS: DiscoverFilters = {
  genres: [],
  providers: [],
  yearFrom: null,
  yearTo: null,
  minRating: null,
  runtimeMin: null,
  runtimeMax: null,
  country: null,
  language: null,
  certification: null,
  monetization: [],
  sort: 'popularity',
  page: 1,
};

const idList = z
  .string()
  .max(200)
  .transform((s) =>
    [...new Set(s.split(/[,|]/).map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0 && n < 10_000_000))].slice(0, 20),
  );
const year = z.coerce.number().int().min(1874).max(2100);
const maxYear = () => new Date().getFullYear() + 5;

const schema = z.object({
  genres: idList.optional().catch(undefined),
  providers: idList.optional().catch(undefined),
  from: year.optional().catch(undefined),
  to: year.optional().catch(undefined),
  rating: z.coerce.number().min(0).max(10).optional().catch(undefined),
  rmin: z.coerce.number().int().min(0).max(1000).optional().catch(undefined),
  rmax: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
  country: z.string().regex(/^[A-Z]{2}$/).optional().catch(undefined),
  lang: z.string().regex(/^[a-z]{2}$/).optional().catch(undefined),
  cert: z.string().regex(/^[\w+-]{1,8}$/).optional().catch(undefined),
  offer: z
    .string()
    .max(80)
    .transform((s) => [...new Set(s.split(',').filter((m): m is Monetization => (MONETIZATIONS as readonly string[]).includes(m)))])
    .optional()
    .catch(undefined),
  sort: z.enum(SORTS).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
});

type SP = Record<string, string | string[] | undefined>;

function first(sp: SP): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (typeof val === 'string' && val !== '') out[k] = val;
  }
  return out;
}

/** searchParams da URL → filtros validados (valores inválidos são ignorados). */
export function parseFilters(sp: SP): DiscoverFilters {
  const p = schema.parse(first(sp));
  let yearFrom = p.from && p.from <= maxYear() ? p.from : null;
  let yearTo = p.to && p.to <= maxYear() ? p.to : null;
  if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
  let runtimeMin = p.rmin ?? null;
  let runtimeMax = p.rmax ?? null;
  if (runtimeMin != null && runtimeMax != null && runtimeMin > runtimeMax) [runtimeMin, runtimeMax] = [runtimeMax, runtimeMin];
  return {
    genres: p.genres ?? [],
    providers: p.providers ?? [],
    yearFrom,
    yearTo,
    minRating: p.rating ?? null,
    runtimeMin,
    runtimeMax,
    country: p.country ?? null,
    language: p.lang ?? null,
    certification: p.cert ?? null,
    monetization: p.offer ?? [],
    sort: (p.sort ?? 'popularity') as SortOption,
    page: p.page ?? 1,
  };
}

/** Filtros → query string canônica (ordem estável, sem defaults). */
export function serializeFilters(f: Partial<DiscoverFilters>): Record<string, string> {
  const q: Record<string, string> = {};
  if (f.genres?.length) q.genres = [...f.genres].sort((a, b) => a - b).join(',');
  if (f.providers?.length) q.providers = [...f.providers].sort((a, b) => a - b).join(',');
  if (f.yearFrom) q.from = String(f.yearFrom);
  if (f.yearTo) q.to = String(f.yearTo);
  if (f.minRating != null) q.rating = String(f.minRating);
  if (f.runtimeMin != null) q.rmin = String(f.runtimeMin);
  if (f.runtimeMax != null) q.rmax = String(f.runtimeMax);
  if (f.country) q.country = f.country;
  if (f.language) q.lang = f.language;
  if (f.certification) q.cert = f.certification;
  if (f.monetization?.length) q.offer = [...f.monetization].sort().join(',');
  if (f.sort && f.sort !== 'popularity') q.sort = f.sort;
  if (f.page && f.page > 1) q.page = String(f.page);
  return q;
}

/** Quantos filtros (além de página) estão ativos. */
export function activeFilterCount(f: DiscoverFilters): number {
  const q = serializeFilters({ ...f, page: 1 });
  return Object.keys(q).length;
}

/**
 * Política de indexação: apenas a listagem sem filtros (e suas páginas) é indexável.
 * Combinações de filtros não têm valor editorial próprio → noindex,follow.
 * Gêneros e plataformas têm páginas próprias indexáveis.
 */
export function isIndexableListing(f: DiscoverFilters): boolean {
  return activeFilterCount(f) === 0;
}
