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

/** Cliente anônimo sem cookies para leituras públicas cacheáveis (ex.: artigos publicados). */
export function getPublicSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(publicEnv.supabaseUrl!, publicEnv.supabasePublishableKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
