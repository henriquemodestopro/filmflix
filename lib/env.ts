/**
 * Variáveis públicas (seguras no cliente). Segredos ficam em lib/env.server.ts,
 * que importa 'server-only' e quebra o build se for usado no cliente.
 */
function clean(v: string | undefined): string | undefined {
  const t = v?.trim();
  return t ? t : undefined;
}

/**
 * URL canônica do site. Ordem: NEXT_PUBLIC_SITE_URL (recomendado, defina o domínio
 * final) → domínio de produção da Netlify ou da Vercel, injetado automaticamente → localhost.
 */
export function resolveSiteUrl(env: Record<string, string | undefined> = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_NETLIFY_PRODUCTION_URL: process.env.NEXT_PUBLIC_NETLIFY_PRODUCTION_URL,
  NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL,
}): string {
  const explicit = clean(env.NEXT_PUBLIC_SITE_URL);
  if (explicit) return explicit.replace(/\/+$/, '');
  const netlify = clean(env.NEXT_PUBLIC_NETLIFY_PRODUCTION_URL);
  if (netlify) return netlify.replace(/\/+$/, '');
  const vercel = clean(env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL);
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}

export const publicEnv = {
  siteName: clean(process.env.NEXT_PUBLIC_SITE_NAME) ?? 'FilmFlix',
  siteUrl: resolveSiteUrl(),
  supabaseUrl: clean(process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  gaMeasurementId: clean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
  gtmId: clean(process.env.NEXT_PUBLIC_GTM_ID),
  adsenseClientId: clean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID),
  adsEnabled: process.env.NEXT_PUBLIC_ADS_ENABLED === 'true',
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabasePublishableKey);
}

/** GA só é válido com ID no formato G-XXXX. */
export function isAnalyticsConfigured(): boolean {
  return Boolean(publicEnv.gaMeasurementId && /^G-[A-Z0-9]+$/.test(publicEnv.gaMeasurementId));
}

/** Google Tag Manager só é válido com ID no formato GTM-XXXX. */
export function isGtmConfigured(): boolean {
  return Boolean(publicEnv.gtmId && /^GTM-[A-Z0-9]{4,12}$/.test(publicEnv.gtmId));
}

/** Anúncios exigem ID ca-pub válido E flag explícita (desligado por padrão). */
export function isAdsConfigured(): boolean {
  return Boolean(
    publicEnv.adsEnabled && publicEnv.adsenseClientId && /^ca-pub-\d{10,20}$/.test(publicEnv.adsenseClientId),
  );
}
