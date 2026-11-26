'use client';
import { Bookmark, Compass, Home, Search, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { homePath, sectionPath } from '@/lib/paths';

/** Navegação inferior no celular: Início / Explorar / Buscar / Minha lista / Perfil. */
export function MobileNavigation() {
  const { t, region } = useI18n();
  const { user } = useUserLists();
  const pathname = usePathname();
  const items = [
    { href: homePath(region), label: t('nav.home'), Icon: Home, exact: true },
    { href: sectionPath(region, 'movies'), label: t('nav.explore'), Icon: Compass },
    { href: sectionPath(region, 'search'), label: t('nav.search'), Icon: Search },
    { href: sectionPath(region, 'my-list'), label: t('nav.myList'), Icon: Bookmark },
    { href: sectionPath(region, user ? 'account' : 'login'), label: t('nav.profile'), Icon: User },
  ];
  return (
    <nav aria-label={t('nav.mainNav')} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${active ? 'text-white' : 'text-muted'}`}>
                <Icon className={`size-5 ${active ? 'text-accent' : ''}`} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
