import 'server-only';

function clean(v: string | undefined): string | undefined {
  const t = v?.trim();
  return t ? t : undefined;
}

/** Segredos — somente servidor. Nunca registrar estes valores em logs. */
export const serverEnv = {
  get tmdbToken() {
    return clean(process.env.TMDB_API_TOKEN);
  },
  get supabaseSecretKey() {
    return clean(process.env.SUPABASE_SECRET_KEY);
  },
  get watchmodeKey() {
    return clean(process.env.WATCHMODE_API_KEY);
  },
  get justwatchToken() {
    return clean(process.env.JUSTWATCH_PARTNER_TOKEN);
  },
  get cronSecret() {
    return clean(process.env.CRON_SECRET);
  },
};

/** Sem token TMDB o site roda em modo demonstração (dados fictícios, noindex). */
export function isDemoMode(): boolean {
  return !serverEnv.tmdbToken;
}
