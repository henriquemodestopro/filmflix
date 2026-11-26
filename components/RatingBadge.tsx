import type { RatingSource } from '@/types/catalog';
import { formatRating } from '@/utils/format';

/**
 * Nota sempre acompanhada da fonte (TMDB ou DEMO). Não renderiza sem nota real.
 * A estrela é um caractere (★), não um SVG: aparece em todo card e deixa o HTML bem mais leve.
 */
export function RatingBadge({ value, source, size = 'sm' }: { value: number | null; source: RatingSource; size?: 'sm' | 'md' }) {
  const v = formatRating(value);
  if (!v) return null;
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${size === 'md' ? 'text-sm' : 'text-xs'}`} title={`${v}/10 · ${source}`}>
      <span className={`text-star ${size === 'md' ? 'text-base' : 'text-sm'} leading-none`} aria-hidden>★</span>
      <span>{v}</span>
      <span className="font-normal text-muted">{source}</span>
    </span>
  );
}
