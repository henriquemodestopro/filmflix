'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';

/** Linha rolável com botões acessíveis (teclado: Tab percorre os cards; setas rolam). */
export function ScrollRow({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <div className="group/row relative">
      <div
        ref={ref}
        role="list"
        aria-label={label}
        className="scroll-row auto-cols-[42%] sm:auto-cols-[28%] md:auto-cols-[21%] lg:auto-cols-[15.5%] xl:auto-cols-[13.5%]"
      >
        {Array.isArray(children) ? children.map((c, i) => <div role="listitem" key={i}>{c}</div>) : <div role="listitem">{children}</div>}
      </div>
      <button
        type="button"
        onClick={() => scroll(-1)}
        aria-label={`${t('common.previous')}: ${label}`}
        className="absolute -left-3 top-[38%] hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-bg/90 opacity-0 shadow-lg transition hover:bg-card focus-visible:opacity-100 group-hover/row:opacity-100 md:grid"
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => scroll(1)}
        aria-label={`${t('common.next')}: ${label}`}
        className="absolute -right-3 top-[38%] hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-bg/90 opacity-0 shadow-lg transition hover:bg-card focus-visible:opacity-100 group-hover/row:opacity-100 md:grid"
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
