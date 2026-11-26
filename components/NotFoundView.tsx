'use client';
import Link from 'next/link';
import { useI18n } from '@/components/providers/I18nProvider';
import { SearchBar } from '@/components/SearchBar';
import { homePath } from '@/lib/paths';

/** Conteúdo da página 404 (cliente: usa o idioma da região). */
export function NotFoundView() {
  const { t, region } = useI18n();
  return (
    <div className="container-ff grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="w-full max-w-xl">
        <p className="font-display text-8xl text-accent" style={{ fontFamily: 'var(--font-display)' }}>404</p>
        <h1 className="mt-2 text-2xl font-bold">{t('states.notFoundTitle')}</h1>
        <p className="mt-2 text-muted">{t('states.notFoundBody')}</p>
        <div className="mt-6 text-left"><SearchBar /></div>
        <Link href={homePath(region)} className="btn btn-primary mt-6">{t('common.backHome')}</Link>
      </div>
    </div>
  );
}
