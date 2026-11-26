import type { QuotaStatus } from '@/features/omdb-import/types';
import type { ImportStore } from '@/repositories/omdb-imports/types';

export const OMDB_PROVIDER = 'omdb';

function intEnv(name: string, fallback: number, min: number, max: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

/**
 * Limite diário da OMDb. O plano gratuito informa 1.000 requisições/dia; ajuste
 * OMDB_DAILY_LIMIT se o seu plano for outro. OMDB_IMPORT_RESERVE deixa uma margem
 * para a navegação do site (que também consulta a OMDb) não ficar sem cota.
 */
export function quotaConfig() {
  const limit = intEnv('OMDB_DAILY_LIMIT', 1000, 1, 1_000_000);
  const reserve = Math.min(intEnv('OMDB_IMPORT_RESERVE', 100, 0, 1_000_000), limit - 1);
  return { limit, reserve };
}

/** Dia contábil em UTC (o horário exato de renovação da OMDb não é documentado; contador é uma estimativa conservadora). */
export function usageDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export async function getQuota(store: ImportStore, now: Date = new Date()): Promise<QuotaStatus> {
  const { limit, reserve } = quotaConfig();
  const day = usageDay(now);
  const used = await store.getUsage(OMDB_PROVIDER, day);
  return { day, used, limit, reserve, remainingForImport: Math.max(0, limit - reserve - used) };
}

/** Reserva `n` requisições para importação. Recusa sem chamar a API quando o orçamento do dia acabou. */
export async function consumeQuota(store: ImportStore, n = 1, now: Date = new Date()): Promise<{ ok: boolean; used: number }> {
  const q = await getQuota(store, now);
  if (q.used + n > q.limit - q.reserve) return { ok: false, used: q.used };
  const used = await store.incrementUsage(OMDB_PROVIDER, q.day, n);
  return { ok: true, used };
}
