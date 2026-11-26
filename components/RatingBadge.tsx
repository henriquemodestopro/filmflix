import { Star } from 'lucide-react';
import type { RatingSource } from '@/types/catalog';
import { formatRating } from '@/utils/format';

/** Nota sempre acompanhada da fonte (TMDB ou DEMO). Não renderiza sem nota real. */
export function RatingBadge({ value, source, size = 'sm' }: { value: number | null; source: RatingSource; size?: 'sm' | 'md' }) {
  const v = formatRating(value);
  if (!v) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold ${size === 'md' ? 'text-sm' : 'text-xs'}`}
      title={`${v}/10 · ${source}`}
    >
      <Star className={`${size === 'md' ? 'size-4' : 'size-3.5'} fill-star text-star`} aria-hidden />
      <span>{v}</span>
      <span className="font-normal text-muted">{source}</span>
    </span>
  );
}
