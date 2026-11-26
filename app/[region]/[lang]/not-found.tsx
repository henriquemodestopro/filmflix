import type { Metadata } from 'next';
import { NotFoundView } from '@/components/NotFoundView';

/** 404 real (status 404 + noindex injetado pelo Next), com título próprio. */
export const metadata: Metadata = {
  title: 'Página não encontrada (404)',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return <NotFoundView />;
}