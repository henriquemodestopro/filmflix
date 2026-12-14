import { describe, expect, it } from 'vitest';
import { titleFaq, titleMetaDescription } from '@/features/title/title-seo';
import { whereToWatchTitle, withPage } from '@/lib/seo/metadata';
import { watchActions } from '@/lib/seo/jsonld';
import { REGIONS, regionIn } from '@/config/regions';
import type { TitleDetails } from '@/types/catalog';
import type { OffersResult, StreamingOffer } from '@/types/streaming';

const d = {
  id: 1, mediaType: 'movie', title: 'A Odisseia', originalTitle: 'The Odyssey', year: 2026, runtime: 150, certification: '14',
  directors: ['Christopher Nolan'], creators: [], cast: [{ id: 1, name: 'Matt Damon', character: 'Odisseu', profilePath: null }, { id: 2, name: 'Zendaya', character: null, profilePath: null }],
  numberOfSeasons: null, numberOfEpisodes: null, overview: 'x',
} as unknown as TitleDetails;

const offer = (providerName: string, monetization: StreamingOffer['monetization'], url: string | null = null, urlKind: StreamingOffer['urlKind'] = null): StreamingOffer => ({
  titleId: 1, titleType: 'movie', providerId: providerName, providerName, providerLogo: null, region: 'BR', monetization, price: null, currency: null,
  quality: null, audioLanguages: null, subtitleLanguages: null, url, urlKind, source: 'tmdb', updatedAt: '',
});
const offers = (list: StreamingOffer[], status: OffersResult['status'] = 'ok'): OffersResult => ({
  status, offers: list, aggregatorUrl: null, source: 'tmdb', attribution: null, fetchedAt: '2026-11-26T10:00:00Z',
});

describe('SEO das páginas de título', () => {
  it('região com preposição correta ("no Brasil", não "em Brasil")', () => {
    expect(regionIn(REGIONS.br, 'pt-BR')).toBe('no Brasil');
    expect(regionIn(REGIONS.us, 'pt-BR')).toBe('nos Estados Unidos');
    expect(regionIn(REGIONS.us, 'en-US')).toBe('in the US');
  });

  it('description própria cita as plataformas reais e fica até 160 caracteres', () => {
    const s = titleMetaDescription(d, offers([offer('Netflix', 'subscription'), offer('Apple TV', 'rent')]), 'pt-BR', 'no Brasil');
    expect(s).toContain('Onde assistir A Odisseia (2026) no Brasil');
    expect(s).toContain('está em Netflix');
    expect(s).not.toContain('…');
    expect(s.length).toBeLessThanOrEqual(160);
    expect(titleMetaDescription(d, null, 'pt-BR', 'no Brasil')).toContain('veja as opções de streaming');
  });

  it('junta planos do mesmo serviço ("Netflix Standard with Ads" → "Netflix")', () => {
    const s = titleMetaDescription(d, offers([offer('Netflix', 'subscription'), offer('Netflix Standard with Ads', 'ads')]), 'pt-BR', 'no Brasil');
    expect(s).toContain('está em Netflix.');
    expect(s).not.toContain('with Ads');
  });

  it('FAQ responde só com dados reais', () => {
    const faq = titleFaq(d, offers([offer('Netflix', 'subscription'), offer('Pluto TV', 'ads')]), 'pt-BR', 'no Brasil');
    const q = Object.fromEntries(faq.map((f) => [f.q, f.a]));
    expect(q['Onde assistir A Odisseia?']).toMatch(/^No Brasil, A Odisseia está disponível em Netflix e Pluto TV/);
    expect(q['A Odisseia está na Netflix?']).toMatch(/^Sim\./);
    expect(q['Dá para assistir A Odisseia de graça?']).toContain('Pluto TV');
    expect(q['Quanto tempo dura A Odisseia?']).toContain('150 minutos');
    expect(q['Qual é a classificação indicativa de A Odisseia?']).toContain('14 anos');
    expect(q['Quem dirigiu A Odisseia?']).toContain('Christopher Nolan');
  });

  it('sem dados de disponibilidade, não afirma nada sobre plataformas', () => {
    const faq = titleFaq(d, offers([], 'error'), 'pt-BR', 'no Brasil');
    expect(faq.some((f) => /Netflix|Onde assistir/.test(f.q))).toBe(false);
  });

  it('WatchAction só com link direto oficial', () => {
    const a = watchActions([offer('Netflix', 'subscription', 'https://www.netflix.com/title/1', 'direct'), offer('Max', 'subscription', 'https://www.themoviedb.org/x', 'aggregator')], 'BR');
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ '@type': 'WatchAction', target: { urlTemplate: 'https://www.netflix.com/title/1' }, expectsAcceptanceOf: { category: 'subscription' } });
  });

  it('description sem plataforma não tem erro de português e nunca usa "…"', () => {
    const s = titleMetaDescription(d, offers([], 'empty'), 'pt-BR', 'no Brasil');
    expect(s).toContain('no Brasil: veja as opções de streaming');
    expect(s).not.toContain('o filme veja');
    const long = { ...d, title: 'Lei & Ordem: Unidade de Vítimas Especiais', mediaType: 'tv' } as unknown as TitleDetails;
    const many = offers(['Netflix', 'Amazon Prime Video', 'Globoplay', 'Max', 'Disney Plus'].map((n) => offer(n, 'subscription')));
    const s2 = titleMetaDescription(long, many, 'pt-BR', 'no Brasil');
    expect(s2.length).toBeLessThanOrEqual(160);
    expect(s2).not.toContain('…');
    expect(s2.endsWith('.')).toBe(true);
  });

  it('título "onde assistir" encurta para caber em 60 caracteres', () => {
    expect(whereToWatchTitle('pt-BR', 'A Odisseia', 2026)).toBe('Onde assistir A Odisseia (2026) online? | FilmFlix');
    const t = whereToWatchTitle('pt-BR', 'Lei & Ordem: Unidade de Vítimas Especiais', 1999);
    expect(t.length).toBeLessThanOrEqual(60);
    // Com o ano daria 62 caracteres: fica sem o ano.
    expect(t).toBe('Onde assistir Lei & Ordem: Unidade de Vítimas Especiais');
    expect(whereToWatchTitle('pt-BR', 'Recep İvedik 8 - Bölüm 1: Veresiye', 2026)).toBe('Onde assistir Recep İvedik 8 - Bölüm 1: Veresiye (2026)');
  });

  it('número da página entra antes da marca', () => {
    expect(withPage('Filmes para assistir online | FilmFlix', 2)).toBe('Filmes para assistir online — 2 | FilmFlix');
    expect(withPage('Filmes | FilmFlix', 1)).toBe('Filmes | FilmFlix');
  });
});
