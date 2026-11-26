import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TranslateFn } from '@/lib/i18n';

/** Paginação rastreável com links reais (?page=N). */
export function Pagination({ page, totalPages, hrefFor, t }: { page: number; totalPages: number; hrefFor: (p: number) => string; t: TranslateFn }) {
  if (totalPages <= 1) return null;
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= totalPages));
  const sorted = [...pages].sort((a, b) => a - b);
  return (
    <nav aria-label={t('common.page', { page, total: totalPages })} className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link rel="prev" href={hrefFor(page - 1)} className="btn btn-ghost">
          <ChevronLeft className="size-4" aria-hidden /> {t('common.previous')}
        </Link>
      )}
      {sorted.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && sorted[i - 1]! < p - 1 && <span className="text-muted" aria-hidden>…</span>}
          {p === page ? (
            <span aria-current="page" className="grid size-11 place-items-center rounded-lg bg-accent font-semibold">{p}</span>
          ) : (
            <Link href={hrefFor(p)} className="grid size-11 place-items-center rounded-lg border border-line hover:bg-card">{p}</Link>
          )}
        </span>
      ))}
      {page < totalPages && (
        <Link rel="next" href={hrefFor(page + 1)} className="btn btn-ghost">
          {t('common.next')} <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}
