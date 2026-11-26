'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, publicEnv } from '@/lib/env';

let client: SupabaseClient | null = null;

/** Cliente do navegador (chave publicável). A segurança dos dados depende das políticas RLS. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) client = createBrowserClient(publicEnv.supabaseUrl!, publicEnv.supabasePublishableKey!);
  return client;
}
