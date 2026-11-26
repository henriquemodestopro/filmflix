import 'server-only';
import { getAdminContext } from '@/lib/auth';
import { getAdminSupabase } from '@/lib/supabase/server';
import { catalogSource, isDemoMode, serverEnv } from '@/lib/env.server';
import { isAdsConfigured, isAnalyticsConfigured, isGtmConfigured, isSupabaseConfigured, publicEnv } from '@/lib/env';

/** Cliente de leitura para telas do admin — só após verificação de papel no servidor. */
export async function adminReader() {
  const ctx = await getAdminContext();
  // Negado: o layout exibe "Acesso restrito" e não renderiza a página; aqui apenas
  // garantimos que nenhum dado seja lido (sem lançar erro durante a renderização paralela).
  if (ctx.kind === 'denied') return { ctx, sb: null, readOnly: true };
  const admin = ctx.kind === 'admin' ? await getAdminSupabase() : null;
  return { ctx, sb: admin?.sb ?? null, readOnly: ctx.kind !== 'admin' };
}

/** Status das integrações — exibe apenas presença/ausência, nunca valores. */
export function integrationStatus() {
  return [
    { name: 'TMDB', ok: !isDemoMode(), note: isDemoMode() ? 'Sem token: modo demonstração' : 'Token configurado' },
    {
      name: 'OMDb (testes locais)',
      ok: Boolean(serverEnv.omdbKey),
      note: !serverEnv.omdbKey ? 'Opcional — não configurado' : catalogSource() === 'omdb' ? 'Chave configurada — catálogo de testes ativo' : 'Chave presente; TMDB tem prioridade',
    },
    { name: 'Supabase (público)', ok: isSupabaseConfigured(), note: isSupabaseConfigured() ? 'URL e chave publicável' : 'Não configurado' },
    {
      name: 'Supabase (secreta)',
      ok: Boolean(serverEnv.supabaseSecretKey),
      note: serverEnv.supabaseSecretKey ? 'Configurada (oculta)' : 'Opcional — admin usa a sessão + RLS; só cron TMDB e métricas agregadas a exigem',
    },
    {
      name: 'IA para rascunhos de artigos',
      ok: Boolean(serverEnv.groqKey || serverEnv.geminiKey),
      note: [serverEnv.groqKey && 'Groq', serverEnv.geminiKey && 'Gemini'].filter(Boolean).join(' + ') || 'Opcional — defina GROQ_API_KEY ou GEMINI_API_KEY',
    },
    { name: 'Watchmode', ok: Boolean(serverEnv.watchmodeKey), note: serverEnv.watchmodeKey ? 'Configurada — validar contrato' : 'Opcional — não configurado' },
    { name: 'JustWatch Partner', ok: false, note: serverEnv.justwatchToken ? 'Token presente; adaptador aguarda contrato' : 'Opcional — não configurado' },
    { name: 'GA4', ok: isAnalyticsConfigured(), note: isAnalyticsConfigured() ? 'Measurement ID válido' : 'Desativado' },
    { name: 'Google Tag Manager', ok: isGtmConfigured(), note: isGtmConfigured() ? `${publicEnv.gtmId} (carrega após consentimento)` : 'Desativado — defina NEXT_PUBLIC_GTM_ID' },
    { name: 'AdSense', ok: isAdsConfigured(), note: isAdsConfigured() ? 'Ativo (requer consentimento)' : 'Desligado (padrão)' },
    { name: 'Cron', ok: Boolean(serverEnv.cronSecret && serverEnv.cronSecret.length >= 16), note: serverEnv.cronSecret ? 'Segredo configurado' : 'CRON_SECRET ausente' },
  ];
}

/** Data ISO (AAAA-MM-DD) de n dias atrás — fora do corpo dos componentes. */
export function daysAgoIso(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}
