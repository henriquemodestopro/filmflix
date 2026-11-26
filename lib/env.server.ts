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
  /** OMDb — chave gratuita para testes locais não comerciais. */
  get omdbKey() {
    return clean(process.env.OMDB_API_KEY);
  },
  /** IA gratuita para rascunhos de artigos (admin). Groq é o mais rápido; Gemini é a reserva. */
  get groqKey() {
    return clean(process.env.GROQ_API_KEY);
  },
  get groqModel() {
    return clean(process.env.GROQ_MODEL) ?? 'openai/gpt-oss-120b';
  },
  get geminiKey() {
    return clean(process.env.GEMINI_API_KEY);
  },
  get geminiModels() {
    return (clean(process.env.GEMINI_MODEL) ?? 'gemini-3.8-flash,gemini-3.5-flash')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
  },
};

/**
 * Sem token TMDB o site não é publicável: noindex, sem sitemap e sem sincronização.
 * (Vale também para o modo OMDb, que é só para testes locais.)
 */
export function isDemoMode(): boolean {
  return !serverEnv.tmdbToken;
}

/** Fonte do catálogo: TMDB (prioritária) → OMDb (testes locais) → demonstração fictícia. */
export function catalogSource(): 'tmdb' | 'omdb' | 'demo' {
  if (serverEnv.tmdbToken) return 'tmdb';
  if (serverEnv.omdbKey) return 'omdb';
  return 'demo';
}
