'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { sectionPath, withQuery } from '@/lib/paths';
import { track } from '@/lib/analytics';
import type { WatchProvider } from '@/types/catalog';

/**
 * Seletor múltiplo de plataformas da região. Logos vêm da TMDB (identificação do
 * serviço). A seleção é lembrada como preferência e leva ao catálogo filtrado real.
 */
export function ProviderFilter({ providers, max = 18 }: { providers: WatchProvider[]; max?: number }) {
  const { t, region } = useI18n();
  const { state, setPreferences, ready } = useUserLists();
  const router = useRouter();
  const [selected, setSelected] = useState<number[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com preferências carregadas do dispositivo
    if (ready) setSelected(state.favoriteProviders.filter((id) => providers.some((p) => p.id === id)));
  }, [ready, state.favoriteProviders, providers]);

  const toggle = (p: WatchProvider) => {
    setSelected((s) => {
      const on = s.includes(p.id);
      if (!on) track('select_streaming_provider', { provider: p.name, region });
      return on ? s.filter((x) => x !== p.id) : [...s, p.id];
    });
  };

  const apply = () => {
    setPreferences({ favoriteProviders: selected });
    router.push(withQuery(sectionPath(region, 'movies'), { providers: selected.join(',') || null }));
  };

  if (providers.length === 0) return null;
  return (
    <div>
      <ul className="flex flex-wrap gap-2" aria-label={t('home.providersTitle')}>
        {providers.slice(0, max).map((p) => {
          const logo = tmdbImage(p.logoPath, 'w92');
          const on = selected.includes(p.id);
          return (
            <li key={p.id}>
              <button type="button" aria-pressed={on} onClick={() => toggle(p)} className="chip pl-1.5">
                {logo ? (
                  <Image src={logo} alt={`Logo ${p.name}`} width={24} height={24} unoptimized={skipOptimization(logo)} className="size-6 rounded-md" />
                ) : (
                  <span className="grid size-6 place-items-center rounded-md bg-card text-[10px] font-bold" aria-hidden>{p.name.slice(0, 2)}</span>
                )}
                {p.name}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={apply} disabled={selected.length === 0} className="btn btn-primary mt-4">
        {t('home.applyProviders')}
      </button>
    </div>
  );
}
