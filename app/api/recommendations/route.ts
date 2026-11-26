import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getRegion } from '@/config/regions';
import { LOCALE_COOKIE, resolveUiLocale } from '@/lib/i18n';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getCatalog } from '@/services/catalog';
import { DEFAULT_FILTERS } from '@/features/catalog/filters';
import { rankRecommendations } from '@/features/recommendations/rank';
import type { TitleSummary } from '@/types/catalog';

const ids = z
  .string()
  .max(200)
  .optional()
  .transform((s) => (s ? s.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 10) : []));

const schema = z.object({
  region: z.string().regex(/^[a-z]{2}$/),
  seed: z.string().regex(/^(movie|tv):\d{1,10}$/).optional(),
  genres: ids,
  providers: ids,
});

/** Recomendações por similaridade (TMDB), gêneros, plataformas e popularidade — sem IA paga. */
export async function GET(req: NextRequest) {
  const rl = rateLimit(`rec:${clientIp(req.headers)}`, 30, 60_000);
  if (!rl.ok) return NextResponse.json({ results: [] }, { status: 429 });
  const p = schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!p.success) return NextResponse.json({ results: [] }, { status: 400 });
  const region = getRegion(p.data.region);
  if (!region) return NextResponse.json({ results: [] }, { status: 400 });
  const ctx = { region, language: resolveUiLocale(region.key, req.cookies.get(LOCALE_COOKIE)?.value) };
  const catalog = getCatalog();

  const lists: { items: TitleSummary[]; weight: number }[] = [];
  if (p.data.seed) {
    const [type, id] = p.data.seed.split(':') as ['movie' | 'tv', string];
    const d = await catalog.details(type, Number(id), ctx);
    if (d.ok) lists.push({ items: [...d.data.recommendations, ...d.data.similar], weight: 3 });
  }
  if (p.data.genres.length || p.data.providers.length) {
    const r = await catalog.discover('movie', { ...DEFAULT_FILTERS, genres: p.data.genres.slice(0, 2), providers: p.data.providers }, ctx);
    if (r.ok) lists.push({ items: r.data.results, weight: 2 });
  }
  if (lists.length === 0) {
    const pop = await catalog.trending('all', 'week', ctx);
    if (pop.ok) lists.push({ items: pop.data.results, weight: 1 });
  }
  const results = rankRecommendations(lists, p.data.genres).slice(0, 24);
  return NextResponse.json({ results }, { headers: { 'Cache-Control': 'private, max-age=300' } });
}
