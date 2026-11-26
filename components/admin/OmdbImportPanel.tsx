'use client';
import { useRef, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, Download, Film, Loader2, Search, Square, StopCircle, Tv } from 'lucide-react';
import {
  importSeedAction,
  importTitleAction,
  lookupImdbAction,
  searchOmdbAction,
} from '@/features/omdb-import/actions';
import type { ImportOutcome, QuotaStatus, SearchHit } from '@/features/omdb-import/types';

type Progress = { label: string; done: number; total: number; counts: Record<string, number>; running: boolean; stopped: '' | 'cancelled' | 'interrupted'; last: ImportOutcome[] };

const STATUS_LABEL: Record<string, string> = {
  imported: 'importados',
  updated: 'atualizados',
  duplicate: 'duplicados ignorados',
  rejected: 'recusados',
  error: 'erros',
  quota: 'sem cota',
};

/** Estimativa: a importação usa 1 requisição por título novo (2 se o ID da lista precisar de correção). */
export function OmdbImportPanel({ initialQuota, seedSize, disabledReason }: { initialQuota: QuotaStatus | null; seedSize: { movies: number; series: number }; disabledReason: string | null }) {
  const router = useRouter();
  const [quota, setQuota] = useState<QuotaStatus | null>(initialQuota);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [lastQuery, setLastQuery] = useState<{ q: string; type: 'all' | 'movie' | 'series'; year: number | null } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [testPassed, setTestPassed] = useState(false);
  const [pending, startTransition] = useTransition();
  const cancelRef = useRef(false);
  const busy = pending || Boolean(progress?.running);
  const disabled = Boolean(disabledReason);

  function runSearch(q: string, type: 'all' | 'movie' | 'series', year: number | null, p: number) {
    startTransition(async () => {
      const r = await searchOmdbAction({ q, type, year, page: p });
      if ('quota' in r && r.quota) setQuota(r.quota);
      if (!r.ok) {
        setMessage({ ok: false, text: r.message });
        return;
      }
      setHits(r.hits);
      setTotal(r.total);
      setPage(r.page);
      setLastQuery({ q, type, year });
      setSelected(new Set());
      setMessage({ ok: true, text: r.total === 0 ? 'Nenhum resultado na OMDb.' : `${r.total} resultado(s) na OMDb — página ${r.page}.` });
    });
  }

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const yearRaw = String(f.get('year') ?? '').trim();
    runSearch(String(f.get('q') ?? ''), f.get('type') as 'all' | 'movie' | 'series', yearRaw ? Number(yearRaw) : null, 1);
  }

  function onLookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = String(new FormData(e.currentTarget).get('imdb') ?? '').trim();
    startTransition(async () => {
      const r = await lookupImdbAction(id);
      if ('quota' in r && r.quota) setQuota(r.quota);
      if (!r.ok) {
        setMessage({ ok: false, text: r.message });
        return;
      }
      setHits([r.hit]);
      setTotal(1);
      setPage(1);
      setLastQuery(null);
      setSelected(new Set());
      setMessage({ ok: true, text: r.hit.alreadyImported ? 'Título já importado.' : 'Título encontrado na OMDb.' });
    });
  }

  /** Executa importações em sequência (uma requisição por vez) com progresso e cancelamento. */
  async function runBatch(label: string, jobs: ((batchId: string) => Promise<{ ok: true; outcome: ImportOutcome; quota: QuotaStatus } | { ok: false; message: string; quota?: QuotaStatus }>)[]) {
    if (jobs.length === 0) return null;
    const batchId = crypto.randomUUID();
    cancelRef.current = false;
    const state: Progress = { label, done: 0, total: jobs.length, counts: {}, running: true, stopped: '', last: [] };
    setProgress({ ...state });
    setMessage(null);
    for (const job of jobs) {
      if (cancelRef.current) {
        state.stopped = 'cancelled';
        break;
      }
      const r = await job(batchId);
      if (r.quota) setQuota(r.quota);
      const outcome: ImportOutcome = r.ok ? r.outcome : { status: 'error', imdbId: null, title: null, message: r.message };
      state.done++;
      state.counts[outcome.status] = (state.counts[outcome.status] ?? 0) + 1;
      state.last = [outcome, ...state.last].slice(0, 8);
      setProgress({ ...state, counts: { ...state.counts } });
      // Sem cota ou acesso: interrompe o lote para não insistir.
      if (outcome.status === 'quota' || (!r.ok && /acesso|configurad/i.test(r.message))) {
        state.stopped = state.done < state.total ? 'interrupted' : '';
        break;
      }
    }
    state.running = false;
    setProgress({ ...state, counts: { ...state.counts } });
    setHits((prev) => prev.map((h) => (state.last.some((o) => o.imdbId === h.imdbId && ['imported', 'updated', 'duplicate'].includes(o.status)) ? { ...h, alreadyImported: true } : h)));
    router.refresh();
    return state;
  }

  const importOne = (id: string) => runBatch('Importação individual', [(b) => importTitleAction({ imdbId: id, batchId: b })]).then(markImported(id));
  const markImported = (id: string) => (s: Progress | null) => {
    if (s && (s.counts.imported || s.counts.updated || s.counts.duplicate)) setHits((prev) => prev.map((h) => (h.imdbId === id ? { ...h, alreadyImported: true } : h)));
  };

  const importSelected = async () => {
    const ids = [...selected];
    const s = await runBatch(`Importação em lote (${ids.length})`, ids.map((id) => (b: string) => importTitleAction({ imdbId: id, batchId: b })));
    if (s) {
      setHits((prev) => prev.map((h) => (selected.has(h.imdbId) ? { ...h, alreadyImported: true } : h)));
      setSelected(new Set());
    }
  };

  const seedTotal = seedSize.movies + seedSize.series;
  const testSeed = async () => {
    // 5 títulos: 3 filmes e 2 séries da lista inicial.
    const idx = [0, 1, 2, seedSize.movies, seedSize.movies + 1];
    const s = await runBatch('Teste com 5 títulos da lista inicial', idx.map((index) => (b: string) => importSeedAction({ index, batchId: b })));
    const ok = s && !s.counts.error && !s.counts.quota && !s.counts.rejected && s.done === 5;
    setTestPassed(Boolean(ok));
    setMessage(ok ? { ok: true, text: 'Teste concluído sem erros. A importação em lote da lista inicial foi liberada.' } : { ok: false, text: 'O teste teve falhas — confira o histórico antes de importar em lote.' });
  };
  const importSeed = () => runBatch(`Lista inicial (${seedSize.movies} filmes + ${seedSize.series} séries)`, Array.from({ length: seedTotal }, (_, index) => (b: string) => importSeedAction({ index, batchId: b })));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const selectable = hits.filter((h) => !h.alreadyImported);
  const allSelected = selectable.length > 0 && selectable.every((h) => selected.has(h.imdbId));
  const totalPages = Math.min(100, Math.max(1, Math.ceil(total / 10)));
  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <div className="space-y-6">
      {disabledReason && <p role="alert" className="rounded-lg border border-red-800/60 bg-red-950/50 p-3 text-sm text-red-100">{disabledReason}</p>}

      {quota && (
        <section aria-label="Cota diária da OMDb" className="rounded-xl border border-line bg-bg-2 p-4 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-bold">Cota diária da OMDb ({quota.day}, UTC)</h2>
            <span className="text-muted">{quota.used} de {quota.limit} requisições · reserva para o site: {quota.reserve} · disponíveis para importação: <strong className="text-white">{quota.remainingForImport}</strong></span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-card" aria-hidden>
            <div className="h-full bg-yellow-400" style={{ width: `${Math.min(100, (quota.used / quota.limit) * 100)}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">Contagem local das requisições feitas pelo importador (estimativa). Duplicados são detectados antes de chamar a API e não consomem cota.</p>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <section className="rounded-xl border border-line bg-bg-2 p-4">
          <h2 className="mb-3 text-lg font-bold">Pesquisar por título</h2>
          <form onSubmit={onSearch} className="grid gap-3 sm:grid-cols-[1fr_150px_110px_auto]">
            <label className="text-sm">
              <span className="mb-1 block font-semibold">Título (em inglês ou original)</span>
              <input name="q" required minLength={2} maxLength={100} className="input" placeholder="Ex.: Interstellar" disabled={disabled || busy} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-semibold">Tipo</span>
              <select name="type" className="input" defaultValue="all" disabled={disabled || busy}>
                <option value="all">Filmes e séries</option>
                <option value="movie">Filmes</option>
                <option value="series">Séries</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-semibold">Ano (opcional)</span>
              <input name="year" type="number" min={1870} max={2100} className="input" disabled={disabled || busy} />
            </label>
            <button type="submit" className="btn btn-primary self-end" disabled={disabled || busy}>
              <Search className="size-4" aria-hidden /> Pesquisar
            </button>
          </form>
        </section>
        <section className="rounded-xl border border-line bg-bg-2 p-4">
          <h2 className="mb-3 text-lg font-bold">Pesquisar pelo ID do IMDb</h2>
          <form onSubmit={onLookup} className="flex items-end gap-3">
            <label className="flex-1 text-sm">
              <span className="mb-1 block font-semibold">ID IMDb</span>
              <input name="imdb" required pattern="tt\d{7,10}" className="input" placeholder="tt0816692" disabled={disabled || busy} />
            </label>
            <button type="submit" className="btn btn-ghost" disabled={disabled || busy}>Buscar</button>
          </form>
        </section>
      </div>

      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-green-400' : 'text-red-400'}`}>{message.text}</p>
      )}

      {pending && !progress?.running && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> Consultando a OMDb…</p>
      )}

      {hits.length > 0 && (
        <section aria-labelledby="omdb-results">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="omdb-results" className="text-lg font-bold">Prévia dos resultados</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="chip text-sm"
                aria-pressed={allSelected}
                disabled={busy || selectable.length === 0}
                onClick={() => setSelected(allSelected ? new Set() : new Set(selectable.map((h) => h.imdbId)))}
              >
                {allSelected ? <CheckSquare className="size-4" aria-hidden /> : <Square className="size-4" aria-hidden />} Selecionar todos
              </button>
              <button type="button" className="btn btn-primary" disabled={disabled || busy || selected.size === 0} onClick={importSelected}>
                <Download className="size-4" aria-hidden /> Importar selecionados ({selected.size})
              </button>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {hits.map((h) => (
              <li key={h.imdbId} className={`rounded-xl border bg-card p-2 ${selected.has(h.imdbId) ? 'border-accent' : 'border-line'}`}>
                <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-bg-2">
                  {h.posterUrl ? (
                    // Prévia administrativa: imagem direta do CDN usado pela OMDb (já permitido na CSP).
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={h.posterUrl} alt={`Pôster: ${h.title}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center text-xs text-muted" role="img" aria-label={`Sem pôster: ${h.title}`}>
                      {h.mediaType === 'tv' ? <Tv className="size-6" aria-hidden /> : <Film className="size-6" aria-hidden />}
                    </div>
                  )}
                  {h.alreadyImported && <span className="absolute left-2 top-2 rounded bg-green-700 px-2 py-0.5 text-xs font-semibold">Já importado</span>}
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-semibold">{h.title}</p>
                <p className="text-xs text-muted">{h.year ?? 's/ ano'} · {h.mediaType === 'tv' ? 'Série' : 'Filme'} · {h.imdbId}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1 text-xs">
                    <input type="checkbox" className="size-4" checked={selected.has(h.imdbId)} disabled={busy || h.alreadyImported} onChange={() => toggle(h.imdbId)} aria-label={`Selecionar ${h.title}`} />
                    Selecionar
                  </label>
                  <button type="button" className="btn btn-ghost px-2 py-1 text-xs" disabled={disabled || busy || h.alreadyImported} onClick={() => importOne(h.imdbId)}>
                    Importar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {lastQuery && totalPages > 1 && (
            <nav aria-label="Páginas de resultados" className="mt-4 flex items-center gap-3 text-sm">
              <button type="button" className="btn btn-ghost" disabled={busy || page <= 1} onClick={() => runSearch(lastQuery.q, lastQuery.type, lastQuery.year, page - 1)}>Anterior</button>
              <span className="text-muted">Página {page} de {totalPages}</span>
              <button type="button" className="btn btn-ghost" disabled={busy || page >= totalPages} onClick={() => runSearch(lastQuery.q, lastQuery.type, lastQuery.year, page + 1)}>Próxima</button>
            </nav>
          )}
        </section>
      )}

      <section className="rounded-xl border border-line bg-bg-2 p-4" aria-labelledby="omdb-seed">
        <h2 id="omdb-seed" className="text-lg font-bold">Lista inicial: {seedSize.movies} filmes e {seedSize.series} séries</h2>
        <p className="mt-1 text-sm text-muted">
          IDs IMDb validados na importação (tipo, ano ±1 e título). Se o ID não conferir, a OMDb é pesquisada por título + ano; sem correspondência válida, a entrada é recusada e registrada no histórico.
          Duplicados são ignorados sem gastar cota. Custo estimado: até {seedTotal} requisições na primeira execução.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" className="btn btn-ghost" disabled={disabled || busy} onClick={testSeed}>1. Testar com 5 títulos</button>
          <button type="button" className="btn btn-primary" disabled={disabled || busy || !testPassed} onClick={importSeed} title={testPassed ? undefined : 'Execute o teste com 5 títulos primeiro'}>
            2. Importar lista inicial em lote
          </button>
        </div>
        {!testPassed && <p className="mt-2 text-xs text-muted">A importação em lote é liberada após um teste de 5 títulos sem erros nesta sessão.</p>}
      </section>

      {progress && (
        <section aria-labelledby="omdb-progress" className="rounded-xl border border-line bg-bg-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="omdb-progress" className="font-bold">{progress.label}</h2>
            {progress.running && (
              <button type="button" className="btn btn-ghost px-3 py-1 text-sm" onClick={() => (cancelRef.current = true)}>
                <StopCircle className="size-4" aria-hidden /> Cancelar
              </button>
            )}
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
            aria-label="Progresso da importação"
            className="mt-3 h-3 overflow-hidden rounded-full bg-card"
          >
            <div className="h-full bg-accent transition-[width] motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm" aria-live="polite">
            {progress.done}/{progress.total} ({pct}%) {progress.running ? '— importando…' : progress.stopped === 'cancelled' ? '— cancelado.' : progress.stopped === 'interrupted' ? '— interrompido (sem cota ou acesso).' : '— concluído.'}{' '}
            {Object.entries(progress.counts).map(([k, v]) => `${v} ${STATUS_LABEL[k] ?? k}`).join(' · ')}
          </p>
          {progress.last.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-muted">
              {progress.last.map((o, i) => (
                <li key={i}><span className="font-semibold text-white">{STATUS_LABEL[o.status] ?? o.status}</span> · {o.title ?? o.imdbId ?? '—'} — {o.message}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
