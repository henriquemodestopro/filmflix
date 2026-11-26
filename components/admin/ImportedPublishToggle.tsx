'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setImportedPublishedAction } from '@/features/omdb-import/actions';

/** Mostrar/ocultar um título importado no site (não apaga dados). */
export function ImportedPublishToggle({ imdbId, published, disabled }: { imdbId: string; published: boolean; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      className="chip text-xs"
      data-active={published}
      disabled={disabled || pending}
      onClick={() =>
        start(async () => {
          await setImportedPublishedAction({ imdbId, published: !published });
          router.refresh();
        })
      }
    >
      {pending ? '…' : published ? 'Publicado' : 'Oculto'}
    </button>
  );
}
