/**
 * Função BACKGROUND da Netlify (até 15 min; o sufixo "-background" no nome é o que a ativa).
 * Executa os jobs recebidos chamando a rota do Next `/api/cron/sync`, uma região
 * por vez, para que cada chamada caiba no limite de 60 s das funções síncronas.
 * Protegida por "Authorization: Bearer $CRON_SECRET" (a URL da função é pública).
 */
import { bearerMatches, isSyncJob, syncRegions } from '../sync-plan';

export default async function handler(req: Request): Promise<void> {
  const secret = process.env.CRON_SECRET;
  if (req.method !== 'POST' || !bearerMatches(req.headers.get('authorization'), secret)) {
    console.log(JSON.stringify({ fn: 'sync-run-background', status: 'unauthorized' }));
    return;
  }
  const base = process.env.URL;
  if (!base) return;

  let jobs: string[] = [];
  try {
    const body = (await req.json()) as { jobs?: unknown };
    jobs = Array.isArray(body.jobs) ? body.jobs.filter(isSyncJob) : [];
  } catch {
    jobs = [];
  }

  for (const job of jobs) {
    for (const region of syncRegions(process.env.SYNC_REGIONS)) {
      const started = Date.now();
      try {
        const res = await fetch(`${base}/api/cron/sync?job=${job}&region=${region}`, {
          headers: { authorization: `Bearer ${secret}` },
          signal: AbortSignal.timeout(70_000),
        });
        const result = (await res.json().catch(() => null)) as { status?: string; message?: string } | null;
        console.log(JSON.stringify({ fn: 'sync-run-background', job, region, http: res.status, status: result?.status, message: result?.message, ms: Date.now() - started }));
      } catch (e) {
        console.log(JSON.stringify({ fn: 'sync-run-background', job, region, status: 'error', error: e instanceof Error ? e.name : 'unknown', ms: Date.now() - started }));
      }
    }
  }
}
