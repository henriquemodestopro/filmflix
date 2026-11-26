import 'server-only';
import { getServerSupabase, getServiceSupabase } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

export type AdminContext =
  | { kind: 'admin'; userId: string; email: string | null }
  | { kind: 'demo' } // somente desenvolvimento sem Supabase: leitura, ações desabilitadas
  | { kind: 'denied'; reason: 'not_configured' | 'unauthenticated' | 'forbidden' };

/**
 * Verificação de administrador SEMPRE no servidor. O papel vem da tabela
 * user_roles (gravável apenas pela chave secreta/administradores), nunca de
 * metadados editáveis pelo usuário.
 */
export async function getAdminContext(): Promise<AdminContext> {
  if (!isSupabaseConfigured()) {
    return process.env.NODE_ENV !== 'production' ? { kind: 'demo' } : { kind: 'denied', reason: 'not_configured' };
  }
  const supabase = await getServerSupabase();
  const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  const user = data.user;
  if (!user) return { kind: 'denied', reason: 'unauthenticated' };
  const svc = getServiceSupabase();
  const client = svc ?? supabase!;
  const { data: role } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .in('role', ['admin', 'editor'])
    .maybeSingle();
  if (!role) return { kind: 'denied', reason: 'forbidden' };
  return { kind: 'admin', userId: user.id, email: user.email ?? null };
}

export async function requireAdminForAction(): Promise<{ userId: string }> {
  const ctx = await getAdminContext();
  if (ctx.kind !== 'admin') throw new Error('forbidden');
  return { userId: ctx.userId };
}
