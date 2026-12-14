'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { bulkPublishArticlesAction, bulkSetAuthorAction, publishDueScheduledArticles, repairAiArticleAction } from '@/features/admin/actions';

export interface ArticleRow {
  id: string;
  title: string;
  locales: string[];
  locale: 'pt-BR' | 'en-US';
  status: string;
  category: string | null;
  author: string;
  /** Palavras no corpo do artigo. */
  words: number;
  score: number | null;
  densityPct: number | null;
  densityOk: boolean;
  ai: boolean;
  when: string | null;
  updatedAt: string;
}

const STATUS: Record<string, string> = { draft: 'rascunho', scheduled: 'agendado', published: 'publicado', archived: 'arquivado' };

/**
 * Lista de artigos com ações em massa: definir o autor (qualquer artigo) e publicar/agendar N por dia.
 * Publicação vale só para rascunhos aptos; o servidor recusa os que estão fora do padrão (densidade 0,3%–3%).
 */
export function ArticlesBulkTable({ rows, readOnly, cronReady, authors, defaultAuthor }: { rows: ArticleRow[]; readOnly: boolean; cronReady: boolean; authors: string[]; defaultAuthor: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<'schedule' | 'now'>('schedule');
  const [perDay, setPerDay] = useState(3);
  const [startDate, setStartDate] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const [hour, setHour] = useState(9);
  const [reviewed, setReviewed] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  const [author, setAuthor] = useState(defaultAuthor);
  const [pending, start] = useTransition();

  // Sem cron configurado, os agendados vencidos são publicados quando o admin abre esta tela.
  useEffect(() => {
    if (readOnly) return;
    void publishDueScheduledArticles().then((n) => { if (n) router.refresh(); }).catch(() => undefined);
  }, [readOnly, router]);

  const eligibleIds = useMemo(() => new Set(rows.filter((r) => r.status === 'draft' && r.densityOk).map((r) => r.id)), [rows]);
  const toPublish = selected.filter((id) => eligibleIds.has(id));
  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(r.id));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  function submit() {
    setMsg(null);
    start(async () => {
      const r = await bulkPublishArticlesAction({ ids: toPublish, mode, perDay, startDate, hour, reviewed });
      setMsg(r ? { ok: r.ok, text: r.message } : null);
      if (r?.ok) { setSelected([]); setReviewed(false); router.refresh(); }
    });
  }

  function applyAuthor() {
    setMsg(null);
    start(async () => {
      const r = await bulkSetAuthorAction({ ids: selected, authorName: author });
      setMsg(r ? { ok: r.ok, text: r.message } : null);
      if (r?.ok) router.refresh();
    });
  }

  async function fix(row: ArticleRow) {
    setFixing(row.id);
    const r = await repairAiArticleAction({ id: row.id, locale: row.locale }).catch(() => null);
    setFixing(null);
    setMsg(r ? { ok: r.ok, text: `${row.title}: ${r.message}` } : { ok: false, text: 'Falha de rede.' });
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {!readOnly && selected.length > 0 && (
        <div className="sticky top-2 z-10 space-y-3 rounded-xl border border-accent/60 bg-bg-2 p-4 shadow-lg">
          <p className="font-semibold">{selected.length} artigo(s) selecionado(s)</p>
          <div className="flex flex-wrap items-end gap-3 border-b border-line pb-3 text-sm">
            <label className="block"><span className="mb-1 block font-semibold">Autor</span>
              <input className="input w-64" list="ff-authors" value={author} maxLength={120} onChange={(e) => setAuthor(e.target.value)} />
              <datalist id="ff-authors">{authors.map((a) => <option key={a} value={a} />)}</datalist>
            </label>
            <button type="button" className="btn btn-ghost" disabled={pending || author.trim().length < 2} onClick={applyAuthor}>
              Definir autor em {selected.length}
            </button>
          </div>
          <p className="text-sm font-semibold">Publicação: {toPublish.length} rascunho(s) apto(s){selected.length > toPublish.length ? ` (os outros ${selected.length - toPublish.length} já foram publicados ou têm a densidade fora de 0,3%–3%)` : ''}</p>
          <div className="flex flex-wrap items-end gap-3 text-sm">
            <label className="block"><span className="mb-1 block font-semibold">Como publicar</span>
              <select className="input" value={mode} onChange={(e) => setMode(e.target.value as 'schedule' | 'now')}>
                <option value="schedule">Aos poucos (recomendado)</option>
                <option value="now">Todos agora</option>
              </select>
            </label>
            {mode === 'schedule' && (
              <>
                <label className="block"><span className="mb-1 block font-semibold">Por dia</span>
                  <input type="number" min={1} max={20} className="input w-24" value={perDay} onChange={(e) => setPerDay(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
                </label>
                <label className="block"><span className="mb-1 block font-semibold">A partir de</span>
                  <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </label>
                <label className="block"><span className="mb-1 block font-semibold">Primeiro horário</span>
                  <select className="input" value={hour} onChange={(e) => setHour(Number(e.target.value))}>
                    {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                  </select>
                </label>
                <span className="pb-2 text-muted">≈ {Math.ceil(toPublish.length / perDay)} dia(s)</span>
              </>
            )}
          </div>
          {mode === 'schedule' && !cronReady && (
            <p className="text-xs text-yellow-300">Cron não configurado (CRON_SECRET + SUPABASE_SECRET_KEY): os agendados vencidos serão publicados quando você abrir esta tela.</p>
          )}
          {mode === 'now' && toPublish.length > 5 && (
            <p className="text-xs text-yellow-300">Publicar muitos artigos de IA de uma vez pode ser visto pelo Google como conteúdo em massa. Prefira “Aos poucos”.</p>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
            <span>Confirmo que <strong>li e revisei</strong> cada artigo selecionado (fatos, disponibilidade, originalidade e direitos da imagem).</span>
          </label>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" disabled={!reviewed || pending || toPublish.length === 0} onClick={submit}>
              {pending ? '…' : mode === 'now' ? `Publicar ${toPublish.length}` : `Agendar ${toPublish.length}`}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setSelected([])}>Limpar seleção</button>
          </div>
        </div>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</p>}

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-bg-2 text-muted">
            <tr>
              <th className="p-3">
                {!readOnly && rows.length > 0 && (
                  <input type="checkbox" aria-label="Selecionar todos os artigos" className="size-4" checked={allSelected}
                    onChange={() => setSelected(allSelected ? [] : rows.map((r) => r.id))} />
                )}
              </th>
              <th className="p-3">Título</th><th className="p-3">Autor</th><th className="p-3">Categoria</th><th className="p-3">SEO</th><th className="p-3">Palavras</th><th className="p-3">Densidade</th>
              <th className="p-3">Status</th><th className="p-3">Publicado/Agendado</th><th className="p-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3">
                  {!readOnly && (
                    <input type="checkbox" className="size-4" aria-label={`Selecionar ${r.title}`} checked={selected.includes(r.id)} onChange={() => toggle(r.id)} />
                  )}
                </td>
                <td className="p-3">{r.title} <span className="text-muted">{r.locales.join(', ')}{r.ai ? ' · IA' : ''}</span></td>
                <td className="p-3">{r.author}</td>
                <td className="p-3">{r.category ?? <span className="text-muted">—</span>}</td>
                <td className={`p-3 font-semibold ${r.score == null ? '' : r.score >= 80 ? 'text-green-400' : r.score >= 50 ? 'text-yellow-300' : 'text-red-400'}`}>{r.score ?? '—'}</td>
                <td className={`p-3 ${r.words >= 800 ? 'text-green-400' : r.words >= 300 ? 'text-yellow-300' : 'text-red-400'}`} title="Recomendado: 800 ou mais">{r.words.toLocaleString('pt-BR')}</td>
                <td className={`p-3 ${r.densityOk ? 'text-green-400' : 'text-red-400'}`}>{r.densityPct == null ? '—' : `${r.densityPct.toFixed(2)}%`}</td>
                <td className="p-3">{STATUS[r.status] ?? r.status}</td>
                <td className="p-3">{r.when?.slice(0, 16).replace('T', ' ') ?? '—'}</td>
                <td className="space-x-3 whitespace-nowrap p-3">
                  <Link href={`/admin/articles/${r.id}?locale=${r.locale}`} className="underline">Editar</Link>
                  {!readOnly && r.ai && r.status === 'draft' && (r.score ?? 0) < 100 && (
                    <button type="button" className="underline" disabled={fixing !== null} onClick={() => fix(r)}>{fixing === r.id ? 'Corrigindo…' : 'Corrigir SEO com IA'}</button>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={10} className="p-6 text-center text-muted">Nenhum artigo ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
