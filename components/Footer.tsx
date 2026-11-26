import Link from 'next/link';
import type { RegionKey } from '@/config/regions';
import type { Section } from '@/config/routes';
import { SITE } from '@/config/site';
import { FilmFlixLogo } from '@/components/FilmFlixLogo';
import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import type { TranslateFn } from '@/lib/i18n';
import { sectionPath } from '@/lib/paths';

export function Footer({ region, t }: { region: RegionKey; t: TranslateFn }) {
  const explore: [Section, string][] = [
    ['movies', 'nav.movies'], ['tv', 'nav.tv'], ['new', 'nav.new'], ['popular', 'nav.popular'], ['top-10', 'nav.top10'],
    ['genres', 'nav.genres'], ['providers', 'nav.providers'], ['free', 'nav.free'], ['blog', 'nav.blog'],
  ];
  const company: [Section, string][] = [
    ['about', 'footer.about'], ['contact', 'footer.contact'], ['editorial', 'footer.editorial'], ['corrections', 'footer.corrections'],
    ['advertising', 'footer.advertising'], ['affiliates', 'footer.affiliates'], ['credits', 'footer.credits'],
  ];
  const legal: [Section, string][] = [
    ['privacy', 'footer.privacy'], ['terms', 'footer.terms'], ['cookies', 'footer.cookies'], ['copyright', 'footer.copyright'],
  ];
  const col = (title: string, links: [Section, string][]) => (
    <div>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-300">{title}</h2>
      <ul className="space-y-2 text-sm text-muted">
        {links.map(([s, k]) => (
          <li key={s}>
            <Link className="hover:text-white" href={sectionPath(region, s)}>{t(k)}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
  const social = Object.entries(SITE.social).filter(([, v]) => v);

  return (
    <footer className="mt-16 border-t border-line bg-bg-2 pb-24 md:pb-0">
      <div className="container-ff grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <FilmFlixLogo />
          <p className="mt-3 max-w-sm text-sm text-muted">{t('meta.slogan')}</p>
          <p className="mt-4 max-w-sm text-sm text-zinc-400">{t('footer.independence')}</p>
          {social.length > 0 && (
            <ul className="mt-4 flex gap-3 text-sm" aria-label={t('footer.social')}>
              {social.map(([name, url]) => (
                <li key={name}><a href={url} rel="me noopener" target="_blank" className="capitalize text-muted hover:text-white">{name}</a></li>
              ))}
            </ul>
          )}
        </div>
        {col(t('footer.explore'), explore)}
        {col(t('footer.company'), company)}
        <div>
          {col(t('footer.legal'), legal)}
          <CookieSettingsButton label={t('footer.cookieSettings')} />
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-ff flex flex-col gap-3 py-6 text-xs text-muted md:flex-row md:items-center md:justify-between">
          <p>{t('footer.rights', { year: new Date().getFullYear() })}</p>
          <div className="flex flex-col gap-1 md:items-end">
            <p className="flex items-center gap-2">
              <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-white">
                {/* Logo oficial TMDB deve ser adicionado conforme as diretrizes de marca (docs/TMDB_SETUP.md) */}
                <span className="rounded bg-gradient-to-r from-[#90cea1] to-[#01b4e4] px-1.5 py-0.5 font-bold text-[#0d253f]">TMDB</span>
              </a>
              {t('footer.tmdb')}
            </p>
            <p>
              {t('footer.justwatch')}{' '}
              <a href="https://www.justwatch.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">JustWatch</a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
