'use client';
import { Play, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';

/**
 * Trailer oficial via YouTube (youtube-nocookie). Só é carregado após o clique —
 * nenhum iframe/cookie de terceiros antes da interação do usuário.
 */
export function TrailerModal({ videoKey, title, className = 'btn btn-ghost' }: { videoKey: string; title: string; className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  if (!/^[\w-]{6,20}$/.test(videoKey)) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Play className="size-4 fill-current" aria-hidden /> {t('hero.trailer')}
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setOpen(false);
        }}
        aria-label={t('trailer.title', { title })}
        className="m-auto w-[min(100vw-1.5rem,64rem)] max-w-none rounded-xl border border-line bg-black p-0 text-white backdrop:bg-black/85"
      >
        <div className="flex items-center justify-between px-4 py-2">
          <p className="truncate text-sm font-semibold">{t('trailer.title', { title })}</p>
          <button type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded hover:bg-white/10" aria-label={t('common.close')}>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {open && (
          <div className="relative aspect-video w-full">
            <iframe
              className="absolute inset-0 h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1&rel=0&modestbranding=1`}
              title={t('trailer.title', { title })}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        )}
      </dialog>
    </>
  );
}
