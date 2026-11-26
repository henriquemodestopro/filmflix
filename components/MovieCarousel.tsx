import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import type { RegionKey } from '@/config/regions';
import type { TranslateFn } from '@/lib/i18n';
import type { SourceResult, Paged, TitleSummary } from '@/types/catalog';
import { MovieCard } from './MovieCard';
import { JsonLd } from './JsonLd';
import { itemListJsonLd } from '@/lib/seo/jsonld';
import { titlePath } from '@/lib/paths';
import { ScrollRow } from './ScrollRow';
import { EmptyState, SourceErrorState } from './states';

export function SectionHeader({ title, href, seeAll, note, id }: { title: string; href?: string; seeAll?: string; note?: string; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 id={id} className="section-title">{title}</h2>
        {note && <p className="mt-1 max-w-2xl text-xs text-muted">{note}</p>}
      </div>
      {href && seeAll && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-muted hover:text-white">
          {seeAll} <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Seção horizontal com estados de erro/vazio explícitos. */
export function MovieCarousel({
  title,
  href,
  result,
  region,
  t,
  note,
  ranked = false,
  // 12 por carrossel mantém o HTML leve; o resto fica no "Ver todos" (auditoria de SEO, item 3).
  limit = 12,
  extra,
  favorite = true,
}: {
  title: string;
  href?: string;
  result: SourceResult<Paged<TitleSummary>>;
  region: RegionKey;
  t: TranslateFn;
  note?: string;
  ranked?: boolean;
  limit?: number;
  extra?: ReactNode;
  /** Botão de favorito em cada card (desligado na home para o HTML ficar leve). */
  favorite?: boolean;
}) {
  const id = `sec-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={id} className="container-ff py-6">
      <SectionHeader id={id} title={title} href={href} seeAll={t('common.seeAll')} note={note} />
      {extra}
      {!result.ok ? (
        <SourceErrorState error={result.error} t={t} />
      ) : result.data.results.length === 0 ? (
        <EmptyState title={t('states.emptyTitle')} />
      ) : (
        <ScrollRow label={title}>
          {result.data.results.slice(0, limit).map((item, i) => (
            <MovieCard key={`${item.mediaType}-${item.id}`} item={item} region={region} t={t} rank={ranked ? i + 1 : undefined} favorite={favorite} />
          ))}
        </ScrollRow>
      )}
    </section>
  );
}

export function MovieGrid({ items, region, t, priorityCount = 0 }: { items: TitleSummary[]; region: RegionKey; t: TranslateFn; priorityCount?: number }) {
  return (
    <>
      {/* ItemList: dados estruturados da lista exibida (auditoria de SEO). */}
      {items.length > 0 && <JsonLd data={itemListJsonLd(items.map((i) => ({ name: i.title, url: titlePath(region, i.mediaType, i.title, i.id) })))} />}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {items.map((item, i) => (
          <li key={`${item.mediaType}-${item.id}`}>
            <MovieCard item={item} region={region} t={t} priority={i < priorityCount} />
          </li>
        ))}
      </ul>
    </>
  );
}
