import { AlertTriangle, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg-2 px-6 py-12 text-center">
      <div className="mb-3 text-muted">{icon ?? <Inbox className="size-8" aria-hidden />}</div>
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-xl border border-red-900/60 bg-red-950/20 px-6 py-10 text-center">
      <AlertTriangle className="mb-3 size-8 text-accent-hover" aria-hidden />
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/**
 * Falha da fonte vs. recurso não oferecido pela fonte atual (ex.: listas no modo OMDb).
 * "not_configured" não é erro: exibe aviso neutro em vez do alerta vermelho.
 */
export function SourceErrorState({ error, t }: { error: string; t: (key: string) => string }) {
  if (error === 'not_configured') return <EmptyState title={t('states.emptyTitle')} body={t('states.needsTmdb')} />;
  return <ErrorState title={t('states.errorTitle')} body={t('states.sourceError')} />;
}
