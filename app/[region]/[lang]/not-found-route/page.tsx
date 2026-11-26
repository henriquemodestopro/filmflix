import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { resolvePageContext } from '@/lib/request-context';

/**
 * Destino interno das URLs desconhecidas (o proxy reescreve para cá). Renderiza o 404
 * dentro do layout da região — HTML completo, com título e status 404 real.
 */
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await resolvePageContext(params);
  return { title: t('states.notFoundTitle'), description: t('states.notFoundBody'), robots: { index: false, follow: true } };
}

export default function NotFoundRoute() {
  notFound();
}
