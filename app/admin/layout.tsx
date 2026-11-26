import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import '../globals.css';
import { bebas, jakarta } from '@/lib/fonts';
import { getAdminContext } from '@/lib/auth';
import { FilmFlixLogo } from '@/components/FilmFlixLogo';

export const metadata: Metadata = {
  title: 'Admin — FilmFlix',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

const MENU: [string, string][] = [
  ['/admin', 'Dashboard'],
  ['/admin/catalog', 'Catálogo'],
  ['/admin/import', 'Importar filmes e séries'],
  ['/admin/reference', 'Gêneros · Plataformas · Países · Idiomas'],
  ['/admin/users', 'Usuários'],
  ['/admin/articles', 'Artigos'],
  ['/admin/seo', 'SEO'],
  ['/admin/ads', 'Anúncios'],
  ['/admin/affiliates', 'Afiliados'],
  ['/admin/sync', 'Sincronização'],
  ['/admin/reports', 'Relatórios'],
  ['/admin/settings', 'Configurações'],
  ['/admin/audit', 'Auditoria'],
];

/** Toda a área /admin é protegida NO SERVIDOR (papel em user_roles). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const ctx = await getAdminContext();
  const denied = ctx.kind === 'denied';
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${bebas.variable}`}>
      <body className="min-h-dvh">
        {denied ? (
          <main className="grid min-h-dvh place-items-center p-6 text-center">
            <div className="max-w-md">
              <FilmFlixLogo className="justify-center" />
              <h1 className="mt-6 text-2xl font-bold">Acesso restrito</h1>
              <p className="mt-2 text-muted">
                {ctx.reason === 'not_configured'
                  ? 'Supabase não configurado neste ambiente.'
                  : ctx.reason === 'unauthenticated'
                    ? 'Entre com uma conta autorizada.'
                    : 'Sua conta não tem permissão de administração.'}
              </p>
              {ctx.reason === 'unauthenticated' && <Link href="/br/entrar" className="btn btn-primary mt-6">Entrar</Link>}
            </div>
          </main>
        ) : (
          <div className="grid min-h-dvh md:grid-cols-[250px_1fr]">
            <aside className="border-b border-line bg-bg-2 p-4 md:border-b-0 md:border-r">
              <Link href="/admin"><FilmFlixLogo /></Link>
              <p className="mt-1 text-xs uppercase tracking-widest text-muted">Administração</p>
              <nav aria-label="Administração" className="mt-6">
                <ul className="flex flex-wrap gap-1 md:block md:space-y-1">
                  {MENU.map(([href, label]) => (
                    <li key={href}><Link href={href} className="block rounded-lg px-3 py-2 text-sm text-zinc-300 hover:bg-card hover:text-white">{label}</Link></li>
                  ))}
                </ul>
              </nav>
              <p className="mt-6 text-xs text-muted">{ctx.kind === 'admin' ? ctx.email : 'Modo demonstração (dev)'}</p>
              <Link href="/br" className="mt-2 inline-block text-xs underline text-muted hover:text-white">Ver site</Link>
            </aside>
            <main className="min-w-0 p-4 md:p-8">
              {ctx.kind === 'demo' && (
                <p role="note" className="mb-6 rounded-lg border border-yellow-700/50 bg-yellow-950/60 p-3 text-sm text-yellow-100">
                  Modo demonstração de desenvolvimento: Supabase não configurado. Telas somente leitura; ações desabilitadas (exceto a importação OMDb, que grava em arquivo local). Em produção, esta área exige login de administrador.
                </p>
              )}
              {children}
            </main>
          </div>
        )}
      </body>
    </html>
  );
}
