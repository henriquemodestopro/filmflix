import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerSupabase, getServiceSupabase } from '@/lib/supabase/server';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { isSameSiteOrigin } from '@/lib/request-origin';

const schema = z.object({ confirm: z.enum(['EXCLUIR', 'DELETE']) });

/**
 * Exclusão de conta (LGPD/GDPR): usuário autenticado exclui a PRÓPRIA conta.
 * Dados pessoais são removidos em cascata (FK on delete cascade).
 * Proteção CSRF: exige Origin do próprio site + JSON + confirmação textual.
 */
export async function POST(req: NextRequest) {
  if (!rateLimit(`del:${clientIp(req.headers)}`, 5, 60_000).ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  if (!isSameSiteOrigin(req, req.headers.get('origin'))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!req.headers.get('content-type')?.includes('application/json')) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'confirmation_required' }, { status: 400 });

  const supabase = await getServerSupabase();
  const admin = getServiceSupabase();
  if (!supabase) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  // Com chave secreta: Auth Admin API. Sem ela: RPC delete_own_account (migration 6), que só apaga auth.uid().
  const { error } = admin ? await admin.auth.admin.deleteUser(data.user.id) : await supabase.rpc('delete_own_account');
  if (error) {
    logger.error('account.delete_failed', { code: error.code });
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
