import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { ActionForm, Field } from '@/components/admin/ActionForm';
import { deleteRedirectAction, saveRedirectAction, saveSeoOverrideAction } from '@/features/admin/actions';
import { publicEnv } from '@/lib/env';

type Redirect = { id: string; from_path: string; to_path: string; status_code: number; active: boolean; hits: number };
type Meta = { entity_type: string; entity_key: string; region: string; meta_title: string | null; noindex: boolean | null };

export default async function SeoAdmin() {
  const { sb, readOnly } = await adminReader();
  const [redirects, metas] = sb
    ? await Promise.all([
        sb.from('seo_redirects').select('id,from_path,to_path,status_code,active,hits').order('created_at', { ascending: false }).limit(200),
        sb.from('seo_metadata').select('entity_type,entity_key,region,meta_title,noindex').order('updated_at', { ascending: false }).limit(100),
      ])
    : [{ data: [] }, { data: [] }];
  return (
    <div className="space-y-10">
      <h1 className="text-3xl font-bold">SEO</h1>
      <section className="rounded-xl border border-line bg-bg-2 p-4 text-sm">
        <h2 className="mb-2 text-lg font-bold">Configuração global</h2>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Templates automáticos: “Onde assistir [TÍTULO] ([ANO]) online? | FilmFlix” (PT) e “Where to watch [TITLE] ([YEAR]) online | FilmFlix” (EN). Overrides abaixo têm prioridade.</li>
          <li>Canonical autorreferente por região; hreflang recíproco apenas entre regiões publicadas (br, us) + x-default → us.</li>
          <li>Filtros e busca interna: noindex,follow. robots.txt bloqueia apenas /admin, /api e /auth.</li>
          <li>Sitemaps: <a className="underline" href={`${publicEnv.siteUrl}/sitemap.xml`}>/sitemap.xml</a> (índice segmentado por região e tipo).</li>
          <li>Modo demonstração: todo o site é noindex.</li>
        </ul>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-line bg-bg-2 p-4">
          <h2 className="mb-3 text-lg font-bold">Override por entidade</h2>
          <ActionForm action={saveSeoOverrideAction} disabled={readOnly}>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Tipo"><select name="entityType" className="input">{['movie', 'tv', 'genre', 'provider', 'article', 'page', 'region'].map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Chave (ID TMDB/slug)"><input name="entityKey" required className="input" /></Field>
              <Field label="Região"><select name="region" className="input"><option value="*">todas</option><option>br</option><option>us</option></select></Field>
            </div>
            <Field label="Meta title"><input name="metaTitle" maxLength={120} className="input" /></Field>
            <Field label="Meta description"><textarea name="metaDescription" maxLength={320} className="input" /></Field>
            <Field label="Palavra-chave principal"><input name="focusKeyword" className="input" /></Field>
            <Field label="Canonical (https)"><input name="canonicalUrl" type="url" className="input" /></Field>
            <div className="flex gap-4 text-sm"><label className="flex gap-2"><input type="checkbox" name="noindex" /> noindex</label><label className="flex gap-2"><input type="checkbox" name="nofollow" /> nofollow</label></div>
          </ActionForm>
        </div>
        <div className="rounded-xl border border-line bg-bg-2 p-4">
          <h2 className="mb-3 text-lg font-bold">Redirecionamento 301</h2>
          <p className="mb-3 text-xs text-muted">Cadeias são achatadas e loops bloqueados pelo banco. Use para slugs antigos.</p>
          <ActionForm action={saveRedirectAction} disabled={readOnly}>
            <Field label="De (caminho)"><input name="from" required placeholder="/br/filmes/slug-antigo-123" className="input" /></Field>
            <Field label="Para (caminho)"><input name="to" required placeholder="/br/filmes/slug-novo-123" className="input" /></Field>
          </ActionForm>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Overrides</h2>
        <Table head={['Tipo', 'Chave', 'Região', 'Título', 'noindex']} rows={((metas.data ?? []) as Meta[]).map((m) => [m.entity_type, m.entity_key, m.region, m.meta_title, m.noindex ? 'sim' : '—'])} />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Redirecionamentos</h2>
        <Table
          head={['De', 'Para', 'Código', 'Ativo', 'Acessos', '']}
          rows={((redirects.data ?? []) as Redirect[]).map((r) => [
            r.from_path, r.to_path, r.status_code, r.active ? 'sim' : 'não', r.hits,
            <form key="d" action={deleteRedirectAction} className="flex items-center gap-2">
              <input type="hidden" name="id" value={r.id} />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="confirm" value="yes" required /> confirmar</label>
              <button className="text-red-400 underline" disabled={readOnly}>Excluir</button>
            </form>,
          ])}
        />
      </section>
    </div>
  );
}
