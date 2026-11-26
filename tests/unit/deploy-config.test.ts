import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveSiteUrl } from '@/lib/env';
import { skipOptimization } from '@/lib/images';
import { bearerMatches, isSyncJob, jobsForHour, syncRegions } from '../../netlify/sync-plan';

describe('resolveSiteUrl', () => {
  it('prioriza NEXT_PUBLIC_SITE_URL e remove barra final', () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'https://filmflix.com/', NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app' })).toBe('https://filmflix.com');
  });
  it('usa o domínio de produção da Vercel quando a URL não foi definida', () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: 'filmflix.vercel.app' })).toBe('https://filmflix.vercel.app');
  });
  it('usa o domínio de produção da Netlify quando a URL não foi definida', () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_NETLIFY_PRODUCTION_URL: 'https://filmflix.netlify.app/' })).toBe('https://filmflix.netlify.app');
  });
  it('cai para localhost sem nenhuma variável', () => {
    expect(resolveSiteUrl({})).toBe('http://localhost:3000');
  });
});

describe('skipOptimization', () => {
  it('serve imagens TMDB direto do CDN do TMDB por padrão', () => {
    expect(skipOptimization('https://image.tmdb.org/t/p/w342/abc.jpg')).toBe(true);
  });
  it('não otimiza imagens de demonstração', () => {
    expect(skipOptimization('/demo/poster-900001.svg')).toBe(true);
  });
  it('mantém a otimização para a logo e imagens próprias', () => {
    expect(skipOptimization('/brand/logo.png')).toBe(false);
  });
});

describe('vercel.json', () => {
  const cfg = JSON.parse(readFileSync('vercel.json', 'utf8')) as { crons?: { path: string; schedule: string }[] };
  it('crons rodam no máximo 1x por dia (limite do plano Hobby)', () => {
    for (const c of cfg.crons ?? []) {
      const [min = '', hour = ''] = c.schedule.split(' ');
      expect(/^\d+$/.test(min) && /^\d+$/.test(hour), `${c.path} → ${c.schedule}`).toBe(true);
    }
  });
});

describe('Netlify: plano de sincronização', () => {
  it('mantém as frequências: popular 6h, trending 12h, releases e availability diários', () => {
    const runs = [0, 6, 12, 18].map((h) => jobsForHour(h));
    expect(runs.filter((j) => j.includes('popular'))).toHaveLength(4);
    expect(runs.filter((j) => j.includes('trending'))).toHaveLength(2);
    expect(runs.filter((j) => j.includes('releases'))).toHaveLength(1);
    expect(runs.filter((j) => j.includes('availability'))).toHaveLength(1);
  });
  it('regiões padrão br,us e validação de SYNC_REGIONS', () => {
    expect(syncRegions(undefined)).toEqual(['br', 'us']);
    expect(syncRegions(' BR , xx1, us ')).toEqual(['br', 'us']);
  });
  it('exige CRON_SECRET (>= 16) e Bearer exato', () => {
    const s = 'a'.repeat(32);
    expect(bearerMatches(`Bearer ${s}`, s)).toBe(true);
    expect(bearerMatches(`Bearer ${s}x`, s)).toBe(false);
    expect(bearerMatches(null, s)).toBe(false);
    expect(bearerMatches('Bearer short', 'short')).toBe(false);
    expect(bearerMatches(`Bearer ${s}`, undefined)).toBe(false);
  });
  it('rejeita jobs desconhecidos', () => {
    expect(isSyncJob('popular')).toBe(true);
    expect(isSyncJob('drop_tables')).toBe(false);
  });
});
