'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { Layers } from 'lucide-react';
import { generateAiBatchItemAction, planAiBatchAction, repairAiArticleAction } from '@/features/admin/actions';
import { ARTICLE_FORMATS, DEFAULT_TARGET_WORDS, FORMAT_LABELS, type ArticleFormat } from '@/services/ai/article-formats';
import { WordTargetSelect } from './WordTargetSelect';
import type { BatchItem } from '@/services/ai/batch-plan';

type Genre = { id: number; name: string };
type RowStatus = { state: 'pending' | 'running' | 'ok' | 'error'; message?: string; id?: string };

const PAUSE_BETWEEN_MS = 4_000; // respeita os limites por minuto dos planos gratuitos
const WAIT_ON_LIMIT_MS = 65_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Gera vários RASCUNHOS em sequência: um por requisição (cabe no tempo das funções
 * da hospedagem). Nada é publicado; cada rascunho precisa de revisão no editor.
 */
export function AiBatchGenerator({ configured, genres }: { configured: boolean; genres: { movie: Genre[]; tv: Genre[] } }) {
  const [type, setType] = useState<'movie' | 'tv'>('movie');
  const [selected, setSelected] = useState<number[]>([]);
  const [perGenre, setPerGenre] = useState(10);
  const [yearsBack, setYearsBack] = useState(3);
  const [format, setFormat] = useState<ArticleFormat>('review');
  const [locale, setLocale] = useState<'pt-BR' | 'en-US'>('pt-BR');
  const [targetWords, setTargetWords] = useState<number>(DEFAULT_TARGET_WORDS);
  const [planning, setPlanning] = useState(false);
  const [planMsg, setPlanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [status, setStatus] = useState<Record<string, RowStatus>>({});
  const [running, setRunning] = useState(false);
  const [waitNote, setWaitNote] = useState('');
  const stopRef = useRef(false);

  const key = (i: BatchItem) => `${i.type}-${i.tmdbId}`;
  const total = selected.length * perGenre;
  const done = Object.values(status).filter((s) => s.state === 'ok').length;
  const errors = Object.values(status).filter((s) => s.state === 'error').length;

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 10 ? s : [...s, id]));

  async function plan() {
    setPlanning(true);
    setPlanMsg(null);
    setItems([]);
    setStatus({});
    const r = await planAiBatchAction({ type, genres: selected, perGenre, yearsBack, format, locale });
    setPlanning(false);
    setPlanMsg(r ? { ok: r.ok, text: r.message } : null);
    if (r?.ok && Array.isArray(r.data)) setItems(r.data as BatchItem[]);
  }

  async function run() {
    stopRef.current = false;
    setRunning(true);
    for (const item of items) {
      if (stopRef.current) break;
      const k = key(item);
      if (status[k]?.state === 'ok') continue;
      setStatus((s) => ({ ...s, [k]: { state: 'running' } }));
      const payload = { type: item.type, tmdbId: item.tmdbId, focusKeyword: item.focusKeyword, format, locale, targetWords };
      let r = await generateAiBatchItemAction(payload).catch(() => null);
      // IA ocupada ou limite por minuto: espera e tenta mais uma vez.
      if (!r?.ok && !stopRef.current && /Nenhuma IA respondeu|429|Limite/i.test(r?.message ?? 'falha de rede')) {
        setWaitNote('As IAs gratuitas pediram uma pausa. Retomando em 1 minuto…');
        await sleep(WAIT_ON_LIMIT_MS);
        setWaitNote('');
        if (!stopRef.current) r = await generateAiBatchItemAction(payload).catch(() => null);
      }
      // Checklist incompleto (ex.: densidade da palavra-chave fora de 0,3%–3%): uma correção automática extra.
      const created = r?.ok ? (r.data as { id: string; score: number; failed: string[] }) : null;
      if (created?.failed.length && !stopRef.current) {
        setStatus((s) => ({ ...s, [k]: { state: 'running', message: 'ajustando SEO…' } }));
        await sleep(PAUSE_BETWEEN_MS);
        const fix = await repairAiArticleAction({ id: created.id, locale }).catch(() => null);
        if (fix?.ok) r = { ok: true, message: fix.message.split(' (')[0] ?? fix.message, data: created };
      }
      setStatus((s) => ({
        ...s,
        [k]: r?.ok ? { state: 'ok', message: r.message, id: (r.data as { id: string }).id } : { state: 'error', message: r?.message ?? 'Falha de rede.' },
      }));
      if (!stopRef.current) await sleep(PAUSE_BETWEEN_MS);
    }
    setRunning(false);
    setWaitNote('');
  }

  const genreList = genres[type];

  return (
    <section aria-labelledby="batch-h" className="space-y-4 rounded-xl border border-line bg-bg-2 p-4">
      <div className="flex items-center gap-2">
        <Layers className="size-5 text-accent" aria-hidden />
        <h2 id="batch-h" className="text-lg font-bold">Gerar vários rascunhos por gênero</h2>
      </div>
      <p className="text-sm text-muted">
        Escolhe os títulos mais populares de cada gênero lançados no período e escreve um rascunho para cada um, um de cada vez.
        Títulos que já têm artigo com a mesma palavra-chave são pulados. Mantenha esta aba aberta durante a geração.
      </p>

      <fieldset disabled={!configured || planning || running} className="space-y-4">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="block text-sm"><span className="mb-1 block font-semibold">Tipo</span>
            <select className="input" value={type} onChange={(e) => { setType(e.target.value as 'movie' | 'tv'); setSelected([]); }}>
              <option value="movie">Filmes</option><option value="tv">Séries</option>
            </select>
          </label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Artigos por gênero</span>
            <input type="number" min={1} max={20} className="input" value={perGenre} onChange={(e) => setPerGenre(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
          </label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Lançados nos últimos</span>
            <select className="input" value={yearsBack} onChange={(e) => setYearsBack(Number(e.target.value))}>
              {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'ano' : 'anos'}</option>)}
            </select>
          </label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Idioma</span>
            <select className="input" value={locale} onChange={(e) => setLocale(e.target.value as 'pt-BR' | 'en-US')}>
              <option value="pt-BR">Português — /br</option><option value="en-US">English — /us</option>
            </select>
          </label>
          <label className="block text-sm md:col-span-2"><span className="mb-1 block font-semibold">Tipo de artigo</span>
            <select className="input" value={format} onChange={(e) => setFormat(e.target.value as ArticleFormat)}>
              {ARTICLE_FORMATS.map((f) => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
            </select>
          </label>
          <WordTargetSelect value={targetWords} onChange={setTargetWords} className="md:col-span-2" />
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Gêneros <span className="font-normal text-muted">({selected.length} de até 10)</span></p>
          <div className="flex flex-wrap gap-2">
            {genreList.map((g) => (
              <button key={g.id} type="button" className="chip" data-active={selected.includes(g.id)} aria-pressed={selected.includes(g.id)} onClick={() => toggle(g.id)}>{g.name}</button>
            ))}
            {!genreList.length && <span className="text-sm text-muted">Gêneros indisponíveis (TMDB não configurado).</span>}
          </div>
        </div>
        <button type="button" className="btn btn-ghost" onClick={plan} disabled={!selected.length || total > 100}>
          {planning ? 'Escolhendo títulos…' : `Escolher ${total || ''} títulos`}
        </button>
        {total > 100 && <p className="text-sm text-red-400">Máximo de 100 artigos por lote.</p>}
      </fieldset>

      {planMsg && <p role={planMsg.ok ? 'status' : 'alert'} className={`text-sm ${planMsg.ok ? 'text-green-400' : 'text-red-400'}`}>{planMsg.text}</p>}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {!running ? (
              <button type="button" className="btn btn-primary" onClick={run} disabled={done === items.length}>
                {done ? `Continuar (${items.length - done} restantes)` : `Gerar ${items.length} rascunhos`}
              </button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => { stopRef.current = true; }}>Pausar depois do atual</button>
            )}
            <span className="text-sm" role="status" aria-live="polite">
              {done}/{items.length} prontos{errors ? ` · ${errors} com erro` : ''}{running ? ` · cerca de ${Math.ceil(((items.length - done - errors) * 15) / 60)} min restantes` : ''}
            </span>
          </div>
          {waitNote && <p className="text-sm text-yellow-300">{waitNote}</p>}
          <div className="h-2 overflow-hidden rounded bg-bg" aria-hidden><div className="h-full bg-accent transition-all" style={{ width: `${(done / items.length) * 100}%` }} /></div>
          <ul className="max-h-96 divide-y divide-line overflow-auto rounded-lg border border-line text-sm">
            {items.map((i) => {
              const s = status[key(i)] ?? { state: 'pending' };
              return (
                <li key={key(i)} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>
                    {i.title} {i.year ? `(${i.year})` : ''} <span className="text-muted">· {i.genreName} · “{i.focusKeyword}”</span>
                  </span>
                  <span className="shrink-0 text-right">
                    {s.state === 'pending' && <span className="text-muted">aguardando</span>}
                    {s.state === 'running' && <span className="text-yellow-300">{s.message ?? 'escrevendo…'}</span>}
                    {s.state === 'ok' && s.id && <Link href={`/admin/articles/${s.id}?locale=${locale}&ai=1`} className="text-green-400 underline">{s.message} Revisar</Link>}
                    {s.state === 'error' && <span className="text-red-400">{s.message}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          {done > 0 && !running && (
            <p className="text-sm text-muted">Os rascunhos estão na lista de artigos abaixo (recarregue a página). Revise e publique aos poucos.</p>
          )}
        </div>
      )}
    </section>
  );
}
