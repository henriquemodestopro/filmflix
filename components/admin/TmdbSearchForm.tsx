'use client';
import { ActionForm } from './ActionForm';
import { searchTmdbAction } from '@/features/admin/actions';

type Hit = { id: number; type: 'movie' | 'tv'; title: string; year: number | null };

export function TmdbSearchForm() {
  return (
    <ActionForm
      action={searchTmdbAction}
      submitLabel="Buscar"
      render={(state) =>
        state?.ok && Array.isArray(state.data) ? (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
            {(state.data as Hit[]).map((h) => (
              <li key={`${h.type}-${h.id}`} className="flex items-center justify-between px-3 py-2">
                <span>{h.title} {h.year ? `(${h.year})` : ''} <span className="text-muted">· {h.type} · ID {h.id}</span></span>
              </li>
            ))}
          </ul>
        ) : null
      }
    >
      <input name="q" required minLength={2} placeholder="Título…" className="input" aria-label="Buscar título na TMDB" />
    </ActionForm>
  );
}
