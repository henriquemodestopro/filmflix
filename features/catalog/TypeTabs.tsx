import Link from 'next/link';
import type { MediaType } from '@/types/catalog';
import type { TranslateFn } from '@/lib/i18n';

/** Alterna filme/série numa página de gênero/plataforma (?type=tv). */
export function TypeTabs({ basePath, active, t, available = ['movie', 'tv'] }: { basePath: string; active: MediaType; t: TranslateFn; available?: MediaType[] }) {
  return (
    <nav aria-label={t('filters.type')} className="container-ff mt-4 flex gap-2">
      {available.map((ty) => (
        <Link key={ty} href={ty === 'movie' ? basePath : `${basePath}?type=tv`} className="chip" data-active={active === ty} aria-current={active === ty ? 'page' : undefined}>
          {ty === 'movie' ? t('nav.movies') : t('nav.tv')}
        </Link>
      ))}
    </nav>
  );
}
