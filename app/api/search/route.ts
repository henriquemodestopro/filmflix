import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getRegion } from '@/config/regions';
import { LOCALE_COOKIE, resolveUiLocale } from '@/lib/i18n';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getCatalog } from '@/services/catalog';
import { getServiceSupabase } from '@/lib/supabase/server';
import { normalizeText } from '@/utils/text';
import { after } from 'next/server';

const query = z.object({
  q: z.string().trim().min(2).max(100),
  region: z.string().regex(/^[a-z]{2}$/),
  page: z.coerce.number().int().min(1).max(20).default(1),
});

/** Autocomplete/busca: token TMDB fica no servidor. */
export async function GET(req: NextRequest) {
  const rl = rateLimit(`search:${clientIp(req.headers)}`, 60, 60_000);
  if (!rl.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '60' } });

  const parsed = query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ results: [] }, { status: 400 });
  const region = getRegion(parsed.data.region);
  if (!region) return NextResponse.json({ results: [] }, { status: 400 });
  const language = resolveUiLocale(region.key, req.cookies.get(LOCALE_COOKIE)?.value);

  const r = await getCatalog().search(parsed.data.q, { region, language }, parsed.data.page);
  if (!r.ok) return NextResponse.json({ results: [], error: 'source_unavailable' }, { status: 502 });

  // Analytics agregado de buscas (termo normalizado, sem IP/usuário)
  after(async () => {
    const sb = getServiceSupabase();
    if (!sb) return;
    await sb.rpc('increment_search', { p_term: normalizeText(parsed.data.q).slice(0, 100), p_region: region.key, p_results: r.data.totalResults });
  });

  return NextResponse.json(
    { results: r.data.results, totalResults: r.data.totalResults, totalPages: r.data.totalPages },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
  );
}
