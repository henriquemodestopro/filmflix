'use client';
import { useActionState, useState, useTransition } from 'react';
import Link from 'next/link';
import { previewMarkdownAction, repairAiArticleAction, saveArticleAction } from '@/features/admin/actions';
import { SEOEditor } from './SEOEditor';
import { wordCount } from '@/lib/seo/score';

export interface ArticleEditorData {
  id: string; locale: 'pt-BR' | 'en-US'; title: string; slug: string; excerpt: string; body: string; coverUrl: string; coverAlt: string;
  authorName: string; categoryId: string; tags: string; metaTitle: string; metaDescription: string; focusKeyword: string;
  canonicalUrl: string; noindex: boolean; status: string; scheduledAt: string;
  /** Gerado por IA (tem o título de origem para a IA corrigir). */
  ai?: boolean;
}

/** "Corrigir com IA" dentro do editor: ajusta o que está fora dos parâmetros e recarrega o texto. */
function AiFixButton({ id, locale, status }: { id: string; locale: 'pt-BR' | 'en-US'; status: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run() {
    const warn = status === 'published'
      ? 'Este artigo já está publicado: a correção altera o texto no site (o endereço continua o mesmo). Alterações não salvas neste editor serão perdidas. Continuar?'
      : 'Alterações não salvas neste editor serão perdidas. Continuar?';
    if (!window.confirm(warn)) return;
    setBusy(true);
    setMsg(null);
    const r = await repairAiArticleAction({ id, locale }).catch(() => null);
    setBusy(false);
    if (!r) return setMsg({ ok: false, text: 'Falha de rede.' });
    // Texto alterado: recarrega o editor com a versão corrigida.
    if (r.ok && r.message.startsWith('Corrigido')) {
      window.location.reload();
      return;
    }
    setMsg({ ok: r.ok, text: r.message });
  }
  return (
    <div className="space-y-1">
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={run}>{busy ? 'Corrigindo com IA… (até 1 min)' : 'Corrigir com IA'}</button>
      <p className="text-xs text-muted">Ajusta nota de SEO, densidade da palavra-chave, tamanho mínimo e título com maiúscula.</p>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</p>}
    </div>
  );
}

/** Editor Markdown com pré-visualização SANITIZADA, metadados, tradução e fluxo editorial. */
export function ArticleEditor({ data, categories, readOnly, siteUrl }: { data: ArticleEditorData; categories: { id: number; name_pt: string }[]; readOnly: boolean; siteUrl: string }) {
  const [state, action, pending] = useActionState(saveArticleAction, null);
  const [body, setBody] = useState(data.body);
  const words = wordCount(body);
  const [preview, setPreview] = useState(false);
  const [html, setHtml] = useState('');
  const [, startPreview] = useTransition();
  const [coverAlt, setCoverAlt] = useState(data.coverAlt);
  const [coverUrl, setCoverUrl] = useState(data.coverUrl);
  const prefix = data.locale === 'pt-BR' ? '/br/blog' : '/us/blog';
  const savedId = (state?.data as { id?: string } | undefined)?.id ?? data.id;

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <input type="hidden" name="id" value={savedId} />
      <input type="hidden" name="locale" value={data.locale} />
      <fieldset disabled={readOnly || pending} className="space-y-4">
        <div className="flex gap-2 text-sm">
          {(['pt-BR', 'en-US'] as const).map((l) => (
            <Link key={l} href={savedId ? `/admin/articles/${savedId}?locale=${l}` : '#'} className="chip" data-active={l === data.locale}>{l}</Link>
          ))}
          <span className="ml-auto text-muted">Status: {data.status}</span>
        </div>
        <label className="block text-sm"><span className="mb-1 block font-semibold">Título</span><input name="title" required minLength={3} maxLength={200} defaultValue={data.title} className="input" /></label>
        <label className="block text-sm"><span className="mb-1 block font-semibold">Resumo</span><textarea name="excerpt" maxLength={400} defaultValue={data.excerpt} className="input min-h-16" /></label>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block font-semibold">Imagem de capa (https, licenciada)</span><input name="coverUrl" type="url" value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} className="input" /></label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Texto alternativo</span><input name="coverAlt" maxLength={200} value={coverAlt} onChange={(e) => setCoverAlt(e.target.value)} className="input" /></label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Autor</span><input name="authorName" maxLength={120} defaultValue={data.authorName} className="input" /></label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Categoria</span>
            <select name="categoryId" defaultValue={data.categoryId} className="input"><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name_pt}</option>)}</select>
          </label>
          <label className="block text-sm md:col-span-2"><span className="mb-1 block font-semibold">Tags (separadas por vírgula)</span><input name="tags" defaultValue={data.tags} className="input" /></label>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-semibold">
              Conteúdo (Markdown){' '}
              <span className={`font-normal ${words >= 800 ? 'text-green-400' : words >= 300 ? 'text-yellow-300' : 'text-red-400'}`}>
                · {words.toLocaleString('pt-BR')} palavras
              </span>
            </span>
            <button type="button" className="underline" onClick={() => { if (!preview) startPreview(async () => setHtml(await previewMarkdownAction(body))); setPreview((p) => !p); }}>{preview ? 'Editar' : 'Pré-visualizar'}</button>
          </div>
          {preview ? (
            <div className="prose-ff min-h-80 rounded-lg border border-line bg-bg-2 p-4" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} className="input min-h-80 font-mono text-sm" />
          )}
          {preview && <input type="hidden" name="body" value={body} />}
          <p className="mt-1 text-xs text-muted">HTML perigoso é removido na renderização. Use links internos (/br/filmes/...) e cite fontes.</p>
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-bg-2 p-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reviewed" className="size-4" /> Confirmo a revisão editorial (originalidade, fontes verificadas, direitos da imagem)</label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">Agendar para</span><input type="datetime-local" name="scheduledAt" defaultValue={data.scheduledAt.slice(0, 16)} className="input max-w-xs" /></label>
          <div className="flex flex-wrap gap-2">
            <button name="intent" value="draft" className="btn btn-ghost">Salvar rascunho</button>
            <button name="intent" value="schedule" className="btn btn-ghost">Agendar</button>
            <button name="intent" value="publish" className="btn btn-primary">Publicar</button>
            {data.status === 'published' && <button name="intent" value="unpublish" className="btn btn-ghost">Despublicar</button>}
          </div>
          {state && <p role={state.ok ? 'status' : 'alert'} className={`text-sm ${state.ok ? 'text-green-400' : 'text-red-400'}`}>{state.message}</p>}
          {data.ai && savedId && data.status !== 'archived' && <AiFixButton id={savedId} locale={data.locale} status={data.status} />}
        </div>
      </fieldset>
      <SEOEditor
        initial={{ metaTitle: data.metaTitle, metaDescription: data.metaDescription, focusKeyword: data.focusKeyword, slug: data.slug, canonicalUrl: data.canonicalUrl, noindex: data.noindex }}
        content={body}
        hasImage={Boolean(coverUrl)}
        imageAlt={coverAlt}
        siteUrl={siteUrl}
        pathPrefix={prefix}
      />
    </form>
  );
}
