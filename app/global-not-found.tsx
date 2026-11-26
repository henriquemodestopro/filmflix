import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { bebas, jakarta } from '@/lib/fonts';
import { FilmFlixLogo } from '@/components/FilmFlixLogo';

export const metadata: Metadata = {
  title: '404 — FilmFlix',
  description: 'Página não encontrada / Page not found',
  robots: { index: false, follow: true },
};

/** 404 real para URLs fora de qualquer rota (ex.: região inexistente). */
export default function GlobalNotFound() {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${bebas.variable}`}>
      <body className="grid min-h-dvh place-items-center bg-bg p-6 text-center">
        <div>
          <FilmFlixLogo className="justify-center" />
          <h1 className="mt-8 font-display text-7xl" style={{ fontFamily: 'var(--font-display)' }}>404</h1>
          <p className="mt-2 text-lg">Página não encontrada · Page not found</p>
          <p className="mt-6 flex justify-center gap-3">
            <Link className="btn btn-primary" href="/br">Brasil</Link>
            <Link className="btn btn-ghost" href="/us">United States</Link>
          </p>
        </div>
      </body>
    </html>
  );
}
