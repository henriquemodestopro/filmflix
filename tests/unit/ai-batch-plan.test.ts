import { describe, expect, it } from 'vitest';
import { isEligible, pickForGenre, scheduleSlots, yearRange } from '@/services/ai/batch-plan';
import { suggestKeyword } from '@/services/ai/article-formats';
import type { TitleSummary } from '@/types/catalog';

const t = (id: number, over: Partial<TitleSummary> = {}): TitleSummary => ({
  id, mediaType: 'movie', title: `Filme ${id}`, originalTitle: `Movie ${id}`, year: 2025, releaseDate: '2025-05-01', overview: 'Sinopse.',
  posterPath: null, backdropPath: null, rating: 7, voteCount: 100, ratingSource: 'TMDB', genreIds: [], popularity: 1, ...over,
});

describe('lote de rascunhos com IA', () => {
  it('últimos N anos incluem o ano atual', () => {
    expect(yearRange(3, new Date('2026-11-26T00:00:00Z'))).toEqual({ from: 2024, to: 2026 });
    expect(yearRange(1, new Date('2026-01-01T00:00:00Z'))).toEqual({ from: 2026, to: 2026 });
  });

  it('só aceita títulos já lançados, com sinopse e votos', () => {
    const today = '2026-11-26';
    expect(isEligible(t(1), today)).toBe(true);
    expect(isEligible(t(2, { releaseDate: '2026-12-20' }), today)).toBe(false);
    expect(isEligible(t(3, { overview: '' }), today)).toBe(false);
    expect(isEligible(t(4, { voteCount: 3 }), today)).toBe(false);
    expect(isEligible(t(5, { releaseDate: null }), today)).toBe(false);
  });

  it('respeita a quantidade, não repete entre gêneros e pula artigos existentes', () => {
    const taken = new Set<string>();
    const existingKeywords = new Set([suggestKeyword('review', 'Filme 2', 'movie', 'pt-BR')]);
    const base = { perGenre: 2, format: 'review' as const, locale: 'pt-BR' as const, today: '2026-11-26', taken, existingKeywords };
    const a = pickForGenre([t(1), t(2), t(3), t(4)], { ...base, genreId: 28, genreName: 'Ação' });
    expect(a.map((x) => x.tmdbId)).toEqual([1, 3]);
    const b = pickForGenre([t(1), t(3), t(5), t(6)], { ...base, genreId: 35, genreName: 'Comédia' });
    expect(b.map((x) => x.tmdbId)).toEqual([5, 6]);
    expect(b[0]).toMatchObject({ genreName: 'Comédia', focusKeyword: 'resenha de filme 5' });
  });

  it('agenda N por dia em dias consecutivos (horário de Brasília)', () => {
    const s = scheduleSlots(7, 3, '2026-12-01', 9);
    expect(s).toHaveLength(7);
    expect(s[0]).toBe('2026-12-01T12:00:00.000Z'); // 09:00 BRT
    expect(s[1]).toBe('2026-12-01T16:00:00.000Z'); // +4 h
    expect(s[3]).toBe('2026-12-02T12:00:00.000Z'); // dia seguinte
    expect(s[6]).toBe('2026-12-03T12:00:00.000Z');
  });

  it('palavra-chave sugerida é limpa e curta', () => {
    expect(suggestKeyword('where-to-watch', 'Duna: Parte Dois', 'movie', 'pt-BR')).toBe('onde assistir duna parte dois');
    expect(suggestKeyword('similar', 'Ruptura', 'tv', 'pt-BR')).toBe('séries parecidas com ruptura');
    expect(suggestKeyword('dubbed', 'Duna', 'movie', 'pt-BR')).toBe('assistir duna dublado');
    expect(suggestKeyword('how-long', 'Ruptura', 'tv', 'pt-BR')).toBe('quantas temporadas tem ruptura');
    expect(suggestKeyword('how-long', 'Duna', 'movie', 'pt-BR')).toBe('duração do filme duna');
    expect(suggestKeyword('parents-guide', 'Duna', 'movie', 'en-US')).toBe('duna age rating');
    expect(suggestKeyword('review', 'X'.repeat(100), 'movie', 'en-US').length).toBeLessThanOrEqual(70);
  });
});
