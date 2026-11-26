'use client';
import { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { countLinks, seoChecks, seoScore } from '@/lib/seo/score';
import { GoogleSearchPreview } from './GoogleSearchPreview';

export interface SeoEditorValue {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  slug: string;
  canonicalUrl: string;
  noindex: boolean;
}

/**
 * Módulo SEO (inspirado em Rank Math): campos, prévia ilustrativa, checklist e
 * pontuação interna 0–100 (não oficial do Google).
 */
export function SEOEditor({
  initial,
  content,
  hasImage,
  imageAlt,
  siteUrl,
  pathPrefix,
}: {
  initial: SeoEditorValue;
  content: string;
  hasImage: boolean;
  imageAlt?: string;
  siteUrl: string;
  pathPrefix: string;
}) {
  const [v, setV] = useState(initial);
  const host = useMemo(() => {
    try {
      return new URL(siteUrl).host;
    } catch {
      return '';
    }
  }, [siteUrl]);
  const links = countLinks(content, host);
  const input = { ...v, content, hasImage, imageAlt, internalLinks: links.internal, externalLinks: links.external };
  const score = seoScore(input);
  const checks = seoChecks(input);
  const color = score >= 80 ? 'text-green-400' : score >= 50 ? 'text-yellow-300' : 'text-red-400';
  const set = (k: keyof SeoEditorValue) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  return (
    <section aria-labelledby="seo-h" className="space-y-4 rounded-xl border border-line bg-bg-2 p-4">
      <div className="flex items-center justify-between">
        <h2 id="seo-h" className="text-lg font-bold">SEO</h2>
        <p className={`text-2xl font-extrabold ${color}`} aria-label={`Pontuação interna ${score} de 100`}>{score}<span className="text-sm text-muted">/100</span></p>
      </div>
      <p className="text-xs text-muted">Pontuação interna da FilmFlix, não é métrica do Google e não garante posicionamento.</p>
      <label className="block text-sm"><span className="mb-1 block font-semibold">Palavra-chave principal</span>
        <input name="focusKeyword" className="input" value={v.focusKeyword} onChange={set('focusKeyword')} maxLength={100} /></label>
      <label className="block text-sm"><span className="mb-1 block font-semibold">Meta title <span className="text-muted">({v.metaTitle.length}/60)</span></span>
        <input name="metaTitle" className="input" value={v.metaTitle} onChange={set('metaTitle')} maxLength={120} /></label>
      <label className="block text-sm"><span className="mb-1 block font-semibold">Meta description <span className="text-muted">({v.metaDescription.length}/160)</span></span>
        <textarea name="metaDescription" className="input min-h-20" value={v.metaDescription} onChange={set('metaDescription')} maxLength={320} /></label>
      <label className="block text-sm"><span className="mb-1 block font-semibold">Slug</span>
        <input name="slug" className="input" value={v.slug} onChange={set('slug')} maxLength={120} pattern="[a-z0-9-]*" /></label>
      <label className="block text-sm"><span className="mb-1 block font-semibold">Canonical (opcional, https)</span>
        <input name="canonicalUrl" className="input" value={v.canonicalUrl} onChange={set('canonicalUrl')} type="url" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="noindex" checked={v.noindex} onChange={set('noindex')} className="size-4" /> noindex</label>
      <GoogleSearchPreview title={v.metaTitle} description={v.metaDescription} url={`${siteUrl}${pathPrefix}/${v.slug}`} />
      <ul className="space-y-1 text-sm">
        {checks.map((c) => (
          <li key={c.id} className="flex items-center gap-2">
            {c.ok ? <CheckCircle2 className="size-4 text-green-400" aria-hidden /> : <XCircle className="size-4 text-red-400" aria-hidden />}
            <span className={c.ok ? '' : 'text-muted'}>{c.message['pt-BR']}</span>
            <span className="sr-only">{c.ok ? 'ok' : 'pendente'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
