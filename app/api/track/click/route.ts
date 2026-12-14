import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getServiceSupabase } from '@/lib/supabase/server';
import { isSameSiteOrigin } from '@/lib/request-origin';

const schema = z.object({
  provider: z.string().min(1).max(80),
  titleId: z.number().int().positive().max(10_000_000_000),
  titleType: z.enum(['movie', 'tv']),
  region: z.string().regex(/^[a-z]{2}$/),
  kind: z.enum(['subscription', 'free', 'ads', 'rent', 'buy']),
  sponsored: z.boolean().optional(),
});

/**
 * Registro AGREGADO de cliques externos (contador por dia/título/plataforma/região).
 * Não armazena IP, user-agent nem identificadores pessoais. Não redireciona (sem open redirect).
 */
export async function POST(req: NextRequest) {
  if (!rateLimit(`click:${clientIp(req.headers)}`, 60, 60_000).ok) return new NextResponse(null, { status: 429 });
  const origin = req.headers.get('origin');
  if (origin && !isSameSiteOrigin(req, origin)) return new NextResponse(null, { status: 403 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const p = schema.safeParse(body);
  if (!p.success) return new NextResponse(null, { status: 400 });
  const sb = getServiceSupabase();
  if (sb) {
    await sb.rpc('increment_click', {
      p_provider: p.data.provider,
      p_title_type: p.data.titleType,
      p_tmdb_id: p.data.titleId,
      p_region: p.data.region,
      p_offer_type: p.data.kind,
      p_sponsored: p.data.sponsored ?? false,
    });
  }
  return new NextResponse(null, { status: 204 });
}
