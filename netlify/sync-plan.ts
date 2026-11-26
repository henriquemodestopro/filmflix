/**
 * Plano de sincronização usado pelas funções da Netlify (netlify/functions).
 * Mantém as frequências da especificação: populares a cada 6h, tendências a cada
 * 12h, lançamentos e disponibilidade 1x/dia. O agendador roda a cada 6h (UTC).
 */
export type SyncJob = 'popular' | 'trending' | 'releases' | 'availability';

export const SYNC_JOBS: readonly SyncJob[] = ['popular', 'trending', 'releases', 'availability'];

/** Regiões publicadas (config/regions.ts → enabled). Sobrescreva com SYNC_REGIONS="br,us". */
export const DEFAULT_SYNC_REGIONS = ['br', 'us'] as const;

export function jobsForHour(hourUtc: number): SyncJob[] {
  const jobs: SyncJob[] = ['popular'];
  if (hourUtc % 12 === 0) jobs.push('trending');
  if (hourUtc === 6) jobs.push('releases');
  if (hourUtc === 18) jobs.push('availability');
  return jobs;
}

export function syncRegions(raw: string | undefined): string[] {
  const list = (raw ?? '')
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter((r) => /^[a-z]{2}$/.test(r));
  return list.length ? list : [...DEFAULT_SYNC_REGIONS];
}

export function isSyncJob(v: unknown): v is SyncJob {
  return typeof v === 'string' && (SYNC_JOBS as readonly string[]).includes(v);
}

/** Comparação em tempo constante do cabeçalho Authorization com o CRON_SECRET. */
export function bearerMatches(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
