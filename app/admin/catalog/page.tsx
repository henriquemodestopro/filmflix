import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { ActionForm, Field } from '@/components/admin/ActionForm';
import { importTitleAction, setTitleFlagsAction } from '@/features/admin/actions';
import { TmdbSearchForm } from '@/components/admin/TmdbSearchForm';

type Row = { id: string; media_type: string; tmdb_id: number; original_title: string; is_published: boolean; is_featured: boolean; last_synced_at: string | null; is_stale: boolean };

export default async function CatalogAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb
    ? await sb.from('titles').select('id,media_type,tmdb_id,original_title,is_published,is_featured,last_synced_at,is_stale').order('updated_at', { ascending: false }).limit(100)
    : { data: [] };
  const toggle = (r: Row, field: 'is_published' | 'is_featured', label: [string, string]) => (
    <form action={setTitleFlagsAction}>
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={String(!r[field])} />
      <button type="submit" className="chip" data-active={r[field]} disabled={readOnly}>{r[field] ? label[0] : label[1]}</button>
    </form>
  );
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Catálogo</h1>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-line bg-bg-2 p-4">
          <h2 className="mb-3 text-lg font-bold">Importar por ID TMDB</h2>
          <ActionForm action={importTitleAction} submitLabel="Importar" disabled={readOnly}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tipo">
                <select name="type" className="input"><option value="movie">Filme</option><option value="tv">Série</option></select>
              </Field>
              <Field label="ID TMDB"><input name="tmdbId" type="number" min={1} required className="input" /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" className="size-4" /> Publicar após importar (revisão editorial feita)</label>
          </ActionForm>
        </section>
        <section className="rounded-xl border border-line bg-bg-2 p-4">
          <h2 className="mb-3 text-lg font-bold">Buscar na TMDB</h2>
          <TmdbSearchForm />
        </section>
      </div>
      <section>
        <h2 className="mb-3 text-xl font-bold">Títulos no banco (100 mais recentes)</h2>
        <Table
          head={['Tipo', 'TMDB', 'Título original', 'Publicação', 'Destaque', 'Sincronizado', 'Status']}
          rows={((data ?? []) as Row[]).map((r) => [
            r.media_type, r.tmdb_id, r.original_title, toggle(r, 'is_published', ['Publicado', 'Rascunho']), toggle(r, 'is_featured', ['Destaque', '—']),
            r.last_synced_at?.slice(0, 16) ?? 'nunca', r.is_stale ? '⚠️ desatualizado' : 'ok',
          ])}
          empty={sb ? 'Nenhum título importado ainda.' : 'Supabase não configurado.'}
        />
      </section>
    </div>
  );
}
