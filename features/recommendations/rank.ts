import type { TitleSummary } from '@/types/catalog';

/**
 * Ranking determinístico: soma pesos das fontes em que o título aparece,
 * bônus por gênero preferido e por nota (com votos), leve bônus de popularidade.
 */
export function rankRecommendations(lists: { items: TitleSummary[]; weight: number }[], favoriteGenres: number[] = []): TitleSummary[] {
  const scores = new Map<string, { item: TitleSummary; score: number }>();
  for (const { items, weight } of lists) {
    items.forEach((item, idx) => {
      const key = `${item.mediaType}:${item.id}`;
      const positional = weight * (1 - Math.min(idx, 40) / 50);
      const prev = scores.get(key);
      if (prev) prev.score += positional;
      else {
        const genreBonus = item.genreIds.filter((g) => favoriteGenres.includes(g)).length * 0.5;
        const ratingBonus = item.rating != null && (item.voteCount ?? 0) >= 50 ? (item.rating - 5) * 0.2 : 0;
        const popBonus = item.popularity ? Math.min(Math.log10(item.popularity + 1) * 0.1, 0.4) : 0;
        scores.set(key, { item, score: positional + genreBonus + ratingBonus + popBonus });
      }
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).map((s) => s.item);
}
