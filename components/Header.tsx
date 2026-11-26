'use client';
import { Bookmark, Heart, Menu, Search, User, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FilmFlixLogo } from '@/components/FilmFlixLogo';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { SearchBar } from '@/components/SearchBar';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import type { Section } from '@/config/routes';
import { homePath, sectionPath } from '@/lib/paths';

const NAV: { section: Section | 'home'; key: string }[] = [
  { section: 'home', key: 'nav.home' },
  { section: 'movies', key: 'nav.movies' },
  { section: 'tv', key: 'nav.tv' },
  { section: 'new', key: 'nav.new' },
  { section: 'popular', key: 'nav.popular' },
  { section: 'genres', key: 'nav.genres' },
  { section: 'providers', key: 'nav.providers' },
  { section: 'free', key: 'nav.free' },
  { section: 'blog', key: 'nav.blog' },
];

export function Header() {
  const { t, region } = useI18n();
  const { user } = useUserLists();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const href = (s: Section | 'home') => (s === 'home' ? homePath(region) : sectionPath(region, s));
  const isActive = (s: Section | 'home') => (s === 'home' ? pathname === homePath(region) : pathname.startsWith(href(s)));

  return (
    <header className={`sticky top-0 z-40 transition-colors ${scrolled || menuOpen ? 'border-b border-line bg-bg/95 backdrop-blur' : 'bg-gradient-to-b from-black/80 to-transparent'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2">
        {t('nav.skipToContent')}
      </a>
      <div className="container-ff flex h-16 items-center gap-3">
        <button
          type="button"
          className="grid size-10 place-items-center rounded-lg hover:bg-white/10 lg:hidden"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
        >
          {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
        <Link href={homePath(region)} aria-label="FilmFlix — home" className="shrink-0">
          <FilmFlixLogo priority />
        </Link>
        <nav aria-label={t('nav.mainNav')} className="ml-4 hidden lg:block">
          <ul className="flex items-center gap-1 text-sm">
            {NAV.map((n) => (
              <li key={n.section}>
                <Link
                  href={href(n.section)}
                  aria-current={isActive(n.section) ? 'page' : undefined}
                  className={`rounded-md px-2.5 py-2 font-medium transition hover:text-white ${isActive(n.section) ? 'text-white' : 'text-zinc-400'}`}
                >
                  {t(n.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <div className="hidden w-64 xl:block">
            <SearchBar />
          </div>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-lg hover:bg-white/10 xl:hidden"
            onClick={() => setSearchOpen((o) => !o)}
            aria-expanded={searchOpen}
            aria-controls="header-search"
            aria-label={t('nav.search')}
          >
            <Search className="size-5" aria-hidden />
          </button>
          <Link href={sectionPath(region, 'favorites')} className="hidden size-10 place-items-center rounded-lg hover:bg-white/10 sm:grid" aria-label={t('nav.favorites')} title={t('nav.favorites')}>
            <Heart className="size-5" aria-hidden />
          </Link>
          <Link href={sectionPath(region, 'my-list')} className="hidden size-10 place-items-center rounded-lg hover:bg-white/10 sm:grid" aria-label={t('nav.myList')} title={t('nav.myList')}>
            <Bookmark className="size-5" aria-hidden />
          </Link>
          <LocaleSwitcher />
          <Link
            href={sectionPath(region, user ? 'account' : 'login')}
            className="ml-1 hidden h-10 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm font-semibold hover:bg-white/20 sm:inline-flex"
          >
            <User className="size-4" aria-hidden /> {user ? t('nav.account') : t('nav.login')}
          </Link>
        </div>
      </div>
      {searchOpen && (
        <div id="header-search" className="container-ff pb-3 xl:hidden">
          <SearchBar autoFocus onNavigate={() => setSearchOpen(false)} />
        </div>
      )}
      {menuOpen && (
        <nav id="mobile-menu" aria-label={t('nav.mainNav')} className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-bg lg:hidden">
          <ul className="container-ff space-y-1 py-4">
            {NAV.map((n) => (
              <li key={n.section}>
                <Link href={href(n.section)} onClick={() => setMenuOpen(false)} aria-current={isActive(n.section) ? 'page' : undefined} className="block rounded-lg px-3 py-3 text-lg font-semibold hover:bg-card">
                  {t(n.key)}
                </Link>
              </li>
            ))}
            <li className="border-t border-line pt-2">
              <Link href={sectionPath(region, 'favorites')} onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-3 hover:bg-card">{t('nav.favorites')}</Link>
            </li>
            <li>
              <Link href={sectionPath(region, 'my-list')} onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-3 hover:bg-card">{t('nav.myList')}</Link>
            </li>
            <li>
              <Link href={sectionPath(region, user ? 'account' : 'login')} onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-3 hover:bg-card">
                {user ? t('nav.account') : t('nav.login')}
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
