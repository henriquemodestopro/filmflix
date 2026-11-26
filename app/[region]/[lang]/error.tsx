'use client';
import { useEffect } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { ErrorState } from '@/components/states';

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    // Apenas o digest (sem detalhes sensíveis) vai para o console
    console.error('ui.error', error.digest ?? 'no-digest');
  }, [error]);
  return (
    <div className="container-ff py-16">
      <ErrorState
        title={t('states.errorTitle')}
        body={t('states.errorBody')}
        action={<button type="button" className="btn btn-primary" onClick={reset}>{t('common.retry')}</button>}
      />
    </div>
  );
}
