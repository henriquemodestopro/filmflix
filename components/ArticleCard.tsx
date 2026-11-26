import Image from 'next/image';
import Link from 'next/link';
import type { RegionKey } from '@/config/regions';
import { articlePath } from '@/lib/paths';
import type { ArticleSummary } from '@/repositories/articles';
import { formatDate } from '@/utils/format';

export function ArticleCard({ article, region, locale }: { article: ArticleSummary; region: RegionKey; locale: string }) {
  return (
    <article className="group overflow-hidden rounded-xl border border-line bg-card">
      <Link href={articlePath(region, article.slug)} className="block">
        <div className="relative aspect-video bg-bg-2">
          {article.coverUrl && (
            <Image src={article.coverUrl} alt={article.coverAlt ?? ''} fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover transition group-hover:scale-[1.02]" />
          )}
        </div>
        <div className="p-4">
          {article.category && <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent-hover">{article.category}</p>}
          <h3 className="line-clamp-2 text-lg font-bold leading-snug">{article.title}</h3>
          {article.excerpt && <p className="mt-2 line-clamp-2 text-sm text-muted">{article.excerpt}</p>}
          <p className="mt-3 text-xs text-muted">
            <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, locale)}</time> · {article.author}
          </p>
        </div>
      </Link>
    </article>
  );
}
