import { isAdsConfigured, publicEnv } from '@/lib/env';
import { catalogSource } from '@/lib/env.server';

/**
 * ads.txt somente com registros reais: a linha do AdSense é derivada do ID de
 * publisher configurado (formato documentado pelo Google) e linhas extras vêm de
 * ADS_TXT_EXTRA (copiadas exatamente do painel de cada rede aprovada).
 * Sem anúncios habilitados → 404 (nenhum registro inventado).
 */
export function GET() {
  if (!isAdsConfigured() || catalogSource() !== 'tmdb') return new Response('Not found', { status: 404 });
  const pub = publicEnv.adsenseClientId!.replace(/^ca-/, '');
  const lines = [`google.com, ${pub}, DIRECT, f08c47fec0942fa0`];
  const extra = (process.env.ADS_TXT_EXTRA ?? '')
    .split(/\\n|\n/)
    .map((l) => l.trim())
    .filter((l) => /^[a-z0-9.-]+\.[a-z]{2,},\s*[\w-]+,\s*(DIRECT|RESELLER)(,\s*[\w]+)?$/i.test(l));
  return new Response([...lines, ...extra].join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
