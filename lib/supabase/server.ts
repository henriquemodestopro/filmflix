import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { isSupabaseConfigured, publicEnv } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';

/** Cliente com a sessão do usuário (cookies) — respeita RLS. null se não configurado. */
export async function getServerSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  const store = await cookies();
  return createServerClient(publicEnv.supabaseUrl!, publicEnv.supabasePublishableKey!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // Chamado de um Server Component: o proxy/rota renova a sessão.
        }
      },
    },
  });
}

/**
 * Cliente administrativo (chave secreta, ignora RLS). Uso exclusivo em rotas
 * protegidas no servidor (admin verificado, cron com segredo). Nunca no cliente.
 */
export function getServiceSupabase(): SupabaseClient | null {
  if (!publicEnv.supabaseUrl || !serverEnv.supabaseSecretKey) return null;
  return createClient(publicEnv.supabaseUrl, serverEnv.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Cliente para o painel administrativo, SOMENTE após getAdminContext() confirmar o papel.
 * Com chave secreta: service_role. Sem ela: a sessão do próprio administrador
 * (chave publicável + cookies), e o banco autoriza pelas políticas RLS (is_staff/is_admin).
 */
export async function getAdminSupabase(): Promise<{ sb: SupabaseClient; privileged: boolean } | null> {
  const svc = getServiceSupabase();
  if (svc) return { sb: svc, privileged: true };
  const session = await getServerSupabase();
  return session ? { sb: session, privileged: false } : null;
}

/** Cliente anônimo sem cookies para leituras públicas cacheáveis (ex.: artigos publicados). */
export function getPublicSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(publicEnv.supabaseUrl!, publicEnv.supabasePublishableKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
