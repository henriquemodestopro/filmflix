/**
 * Função AGENDADA da Netlify (equivalente aos crons do vercel.json).
 * Roda a cada 6h e apenas enfileira o trabalho na função background
 * `sync-run-background` (limite de 15 min), pois funções agendadas têm 30 s.
 * Só executa em deploys publicados (não em previews). Requer CRON_SECRET.
 */
import { jobsForHour } from '../sync-plan';

export default async function handler(): Promise<Response> {
  const base = process.env.URL; // URL principal do site, injetada pela Netlify
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.log(JSON.stringify({ fn: 'sync-scheduler', status: 'skipped', reason: 'URL ou CRON_SECRET ausente' }));
    return new Response(null, { status: 204 });
  }
  const jobs = jobsForHour(new Date().getUTCHours());
  const res = await fetch(`${base}/.netlify/functions/sync-run-background`, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ jobs }),
  });
  console.log(JSON.stringify({ fn: 'sync-scheduler', jobs, status: res.status }));
  return new Response(null, { status: 204 });
}

export const config = { schedule: '0 */6 * * *' };
