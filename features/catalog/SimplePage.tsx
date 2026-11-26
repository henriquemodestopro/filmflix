import type { ReactNode } from 'react';
import { Breadcrumbs, type Crumb } from '@/components/Breadcrumbs';

export function PageHeader({ title, intro, crumbs, children }: { title: string; intro?: string; crumbs: Crumb[]; children?: ReactNode }) {
  return (
    <header className="container-ff pb-2 pt-6">
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-4 font-display text-5xl tracking-wide md:text-6xl" style={{ fontFamily: 'var(--font-display)' }}>{title}</h1>
      {intro && <p className="mt-2 max-w-3xl text-muted">{intro}</p>}
      {children}
    </header>
  );
}
