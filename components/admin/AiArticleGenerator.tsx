'use client';
import { useActionState, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { generateAiArticleAction, searchTmdbAction } from '@/features/admin/actions';
import { ARTICLE_FORMATS, DEFAULT_TARGET_WORDS, FORMAT_LABELS, suggestKeyword, type ArticleFormat } from '@/services/ai/article-formats';
import { WordTargetSelect } from './WordTargetSelect';

type Hit = { id: number; type: 'movie' | 'tv'; title: string; year: number | null };

/**
 * Gera um rascunho de artigo com IA a partir de um título real do TMDB.
 * O rascunho abre no editor para revisão; nada é publicado automaticamente.
 */
export function AiArticleGenerator({ configured }: { configured: boolean }) {
  const [search, searchAction, searching] = useActionState(searchTmdbAction, null);
  const [gen, genAction, generating] = useActionState(generateAiArticleAction, null);
  const [picked, setPicked] = useState<Hit | null>(null);
  const [format, setFormat] = useState<ArticleFormat>('review');
  const [keyword, setKeyword] = useState('');
  const [locale, setLocale] = useState<'pt-BR' | 'en-US'>('pt-BR');
  const [targetWords, setTargetWords] = useState<number>(DEFAULT_TARGET_WORDS);

  const pick = (h: Hit, f = format, l = locale) => {
    setPicked(h);
    setKeyword(suggestKeyword(f, h.title, h.type, l));
  };

  return (
    <section aria-labelledby="ai-h" className="space-y-4 rounded-xl border border-line bg-bg-2 p-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-5 text-accent" aria-hidden />
        <h2 id="ai-h" className="text-lg font-bold">Gerar um rascunho com IA</h2>
      </div>
      <p className="text-sm text-muted">
        A IA escreve usando apenas dados reais do TMDB (sinopse, elenco, gêneros, onde assistir) e segue o checklist de SEO.
        O artigo é salvo como <strong>rascunho</strong>: revise, ajuste e só então publique.
      </p>
      {!configured && (
        <p role="alert" className="text-sm text-yellow-300">Cadastre GROQ_API_KEY (ou GEMINI_API_KEY) nas variáveis de ambiente e o TMDB_API_TOKEN para usar esta função.</p>
      )}

      <form action={searchAction} className="flex gap-2">
        <input name="q" required minLength={2} placeholder="1. Busque o filme ou série…" className="input" aria-label="Buscar título na TMDB" disabled={!configured} />
        <button className="btn btn-ghost" disabled={!configured || searching}>{searching ? '…' : 'Buscar'}</button>
      </form>
      {search && !search.ok && <p role="alert" className="text-sm text-red-400">{search.message}</p>}
      {search?.ok && Array.isArray(search.data) && (
        <ul className="divide-y divide-line rounded-lg border border-line text-sm">
          {(search.data as Hit[]).map((h) => {
            const active = picked?.id === h.id && picked.type === h.type;
            return (
              <li key={`${h.type}-${h.id}`}>
                <button type="button" onClick={() => pick(h)} aria-pressed={active} className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-bg ${active ? 'bg-bg font-semibold' : ''}`}>
                  <span>{h.title} {h.year ? `(${h.year})` : ''}</span>
                  <span className="text-muted">{h.type === 'movie' ? 'filme' : 'série'} · ID {h.id}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {picked && (
        <form action={genAction} className="space-y-3">
          <input type="hidden" name="type" value={picked.type} />
          <input type="hidden" name="tmdbId" value={picked.id} />
          <fieldset disabled={generating} className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-semibold">2. Tipo de artigo</span>
              <select name="format" value={format} className="input" onChange={(e) => { const f = e.target.value as ArticleFormat; setFormat(f); pick(picked, f); }}>
                {ARTICLE_FORMATS.map((f) => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">3. Palavra-chave principal</span>
              <input name="focusKeyword" required minLength={3} maxLength={70} value={keyword} onChange={(e) => setKeyword(e.target.value)} className="input" />
              <span className="mt-1 block text-xs text-muted">Como as pessoas pesquisam no Google. Curta e sem pontuação.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">Idioma</span>
              <select name="locale" value={locale} onChange={(e) => { const l = e.target.value as 'pt-BR' | 'en-US'; setLocale(l); pick(picked, format, l); }} className="input">
                <option value="pt-BR">Português (Brasil) — /br</option>
                <option value="en-US">English (US) — /us</option>
              </select>
            </label>
            <WordTargetSelect name="targetWords" value={targetWords} onChange={setTargetWords} className="md:col-span-2" />
          </fieldset>
          <button type="submit" className="btn btn-primary" disabled={generating || !configured}>
            {generating ? `Escrevendo o artigo… (até ${targetWords >= 3500 ? '3 min' : targetWords >= 2500 ? '2 min' : targetWords >= 1500 ? '1 min' : '45 s'})` : `Gerar rascunho sobre "${picked.title}"`}
          </button>
          {gen && !gen.ok && <p role="alert" className="text-sm text-red-400">{gen.message}</p>}
        </form>
      )}
    </section>
  );
}
