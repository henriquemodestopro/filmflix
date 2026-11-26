import Link from 'next/link';
import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { OmdbImportPanel } from '@/components/admin/OmdbImportPanel';
import { ImportedPublishToggle } from '@/components/admin/ImportedPublishToggle';
import { serverEnv } from '@/lib/env.server';
import { getImportStore, importStorageKind } from '@/repositories/omdb-imports';
import { getQuota } from '@/services/omdb-import/quota';
import { OMDB_SEED_MOVIES, OMDB_SEED_SERIES } from '@/config/omdb-seed';
import type { ImportAction } from '@/features/omdb-import/types';

export const metadata = { title: 'Importar filmes e séries — Admin FilmFlix' };

const ACTION_LABEL: Record<ImportAction, string> = {
  imported: '✅ importado',
  updated: '🔄 atualizado',
  duplicate: '⏭️ duplicado',
  rejected: '⛔ recusado',
  error: '⚠️ erro',
  quota: '⏳ sem cota',
};

export default async function ImportAdminPage() {
  const { ctx } = await adminReader();
  if (ctx.kind === 'denied') return null;
  const kind = importStorageKind();
  const store = await getImportStore();
  const [quota, history, titles] = store
    ? await Promise.all([getQuota(store), store.listHistory(60), store.listTitles({ includeUnpublished: true })])
    : [null, [], []];

  const disabledReason = !serverEnv.omdbKey
    ? 'OMDB_API_KEY não configurada no servidor. Veja docs/OMDB_SETUP.md.'
    : kind === 'misconfigured'
      ? 'Supabase incompleto: SUPABASE_SECRET_KEY definida sem a URL e a chave publicável (defina as duas, ou remova a secreta para usar o armazenamento local).'
      : null;
  const movies = titles.filter((t) => t.mediaType === 'movie').length;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Importar filmes e séries</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          Fonte: <a className="underline" href="https://www.omdbapi.com/" target="_blank" rel="noopener noreferrer">OMDb API</a> — uso exclusivo para testes <strong>não comerciais</strong> até haver autorização comercial.
          A chave fica no servidor; o navegador recebe apenas os dados tratados. São importados somente os dados que a OMDb fornece (pôster, sinopse, gênero, duração, ano, elenco, direção, notas e classificação). A OMDb não fornece links de streaming — nada é inventado.
        </p>
      </header>

      <section aria-label="Armazenamento" className={`rounded-lg border p-3 text-sm ${kind === 'supabase' ? 'border-green-800/60 bg-green-950/40 text-green-100' : 'border-yellow-700/50 bg-yellow-950/60 text-yellow-100'}`}>
        {kind === 'supabase' ? (
          <p>Armazenamento: <strong>Supabase</strong> (tabelas <code>omdb_titles</code>, <code>omdb_import_history</code>, <code>api_usage_daily</code>).</p>
        ) : kind === 'local' ? (
          <p>
            <strong>Pendência: Supabase não conectado.</strong> As importações estão sendo gravadas no arquivo local <code>.data/omdb-imports.json</code> (fora do Git), somente nesta máquina.
            Para usar o banco, execute <code>SUPABASE_SETUP.sql</code> no Supabase e configure <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> — veja <code>docs/OMDB_IMPORT.md</code>.
          </p>
        ) : (
          <p><strong>Supabase incompleto</strong> — importação bloqueada até definir a URL e a chave publicável.</p>
        )}
      </section>

      <OmdbImportPanel initialQuota={quota} seedSize={{ movies: OMDB_SEED_MOVIES.length, series: OMDB_SEED_SERIES.length }} disabledReason={disabledReason} />

      <section aria-labelledby="imported-titles">
        <h2 id="imported-titles" className="mb-1 text-xl font-bold">Títulos importados ({titles.length}: {movies} filmes, {titles.length - movies} séries)</h2>
        <p className="mb-3 text-sm text-muted">Publicados aparecem na homepage (organizados por tipo, gênero e nota IMDb) e nas páginas de Filmes, Séries e Gêneros.</p>
        <Table
          head={['Pôster', 'Título', 'Tipo', 'Ano', 'Gêneros', 'IMDb', 'Importado em', 'Visibilidade']}
          rows={titles.slice(0, 300).map((t) => [
            t.posterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.posterUrl.replace(/_SX\d+\.jpg$/, '_SX92.jpg')} alt="" width={36} height={54} loading="lazy" className="rounded" />
            ) : '—',
            <span key="t"><span className="font-semibold">{t.title}</span><br /><span className="text-xs text-muted">{t.imdbId}</span></span>,
            t.mediaType === 'tv' ? 'Série' : 'Filme',
            t.raw.Year ?? '—',
            t.genres.join(', ') || '—',
            t.imdbRating !== null ? `${t.imdbRating.toFixed(1)}` : '—',
            t.importedAt.slice(0, 16).replace('T', ' '),
            <ImportedPublishToggle key="p" imdbId={t.imdbId} published={t.isPublished} disabled={Boolean(disabledReason)} />,
          ])}
          empty="Nenhum título importado ainda."
        />
        {titles.length > 300 && <p className="mt-2 text-xs text-muted">Exibindo os 300 mais recentes.</p>}
      </section>

      <section aria-labelledby="import-history">
        <h2 id="import-history" className="mb-3 text-xl font-bold">Histórico de importações (60 mais recentes)</h2>
        <Table
          head={['Quando (UTC)', 'Resultado', 'Título', 'ID IMDb', 'Detalhes', 'Lote']}
          rows={history.map((h) => [
            h.createdAt.slice(0, 19).replace('T', ' '),
            ACTION_LABEL[h.action] ?? h.action,
            h.title ?? '—',
            h.imdbId ?? '—',
            <span key="m" className="text-xs">{h.message ?? '—'}</span>,
            h.batchId ? <code key="b" className="text-xs">{h.batchId.slice(0, 8)}</code> : '—',
          ])}
          empty="Sem importações registradas."
        />
      </section>

      <p className="text-xs text-muted">
        Dados: OMDb API (licença CC BY-NC 4.0 — não comercial). Ao obter licença comercial/TMDB, migre o catálogo para a importação TMDB em <Link href="/admin/catalog" className="underline">Catálogo</Link>.
      </p>
    </div>
  );
}
