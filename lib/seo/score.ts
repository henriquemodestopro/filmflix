/**
 * Pontuação editorial INTERNA de SEO (0–100), inspirada em checklists como o do Rank Math.
 * Não é uma métrica do Google e não garante posicionamento.
 */
import { normalizeText } from '@/utils/text';

export interface SeoInput {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  slug: string;
  content: string; // texto/markdown
  hasImage: boolean;
  imageAlt?: string;
  internalLinks: number;
  externalLinks: number;
  noindex: boolean;
}

export interface SeoCheck {
  id: string;
  ok: boolean;
  weight: number;
  message: { 'pt-BR': string; 'en-US': string };
}

export function wordCount(text: string): number {
  return text.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
}

export function countLinks(markdown: string, siteHost: string): { internal: number; external: number } {
  const re = /\]\(([^)\s]+)[^)]*\)|href="([^"]+)"/g;
  let internal = 0;
  let external = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown))) {
    const url = m[1] ?? m[2] ?? '';
    if (url.startsWith('/') || url.includes(siteHost)) internal++;
    else if (/^https?:\/\//.test(url)) external++;
  }
  return { internal, external };
}

export function seoChecks(i: SeoInput): SeoCheck[] {
  const kw = normalizeText(i.focusKeyword);
  const title = normalizeText(i.metaTitle);
  const desc = normalizeText(i.metaDescription);
  const body = normalizeText(i.content);
  const words = wordCount(i.content);
  const firstPara = normalizeText(i.content.split(/\n\s*\n/)[0] ?? '');
  const density = kw && words ? (body.split(kw).length - 1) / words : 0;
  const tl = i.metaTitle.length;
  const dl = i.metaDescription.length;
  const c = (id: string, ok: boolean, weight: number, pt: string, en: string): SeoCheck => ({ id, ok, weight, message: { 'pt-BR': pt, 'en-US': en } });
  return [
    c('kw-set', kw.length > 0, 10, 'Palavra-chave principal definida', 'Focus keyword set'),
    c('kw-title', !!kw && title.includes(kw), 12, 'Palavra-chave no meta title', 'Keyword in meta title'),
    c('kw-desc', !!kw && desc.includes(kw), 8, 'Palavra-chave na meta description', 'Keyword in meta description'),
    c('kw-slug', !!kw && i.slug.includes(kw.replace(/\s+/g, '-')), 6, 'Palavra-chave no slug', 'Keyword in slug'),
    c('kw-intro', !!kw && firstPara.includes(kw), 6, 'Palavra-chave no primeiro parágrafo', 'Keyword in first paragraph'),
    c('kw-density', density > 0.003 && density < 0.03, 6, 'Densidade da palavra-chave entre 0,3% e 3%', 'Keyword density between 0.3% and 3%'),
    c('title-len', tl >= 30 && tl <= 60, 12, 'Meta title entre 30 e 60 caracteres', 'Meta title 30–60 characters'),
    c('desc-len', dl >= 120 && dl <= 160, 10, 'Meta description entre 120 e 160 caracteres', 'Meta description 120–160 characters'),
    c('slug-len', i.slug.length > 0 && i.slug.length <= 75 && /^[a-z0-9-]+$/.test(i.slug), 5, 'Slug curto e limpo', 'Short, clean slug'),
    c('length', words >= 300, 10, 'Conteúdo com pelo menos 300 palavras', 'Content has at least 300 words'),
    c('image', i.hasImage && (!!i.imageAlt?.trim() || i.imageAlt === undefined), 5, 'Imagem com texto alternativo', 'Image with alt text'),
    c('internal', i.internalLinks >= 1, 5, 'Contém links internos', 'Has internal links'),
    c('external', i.externalLinks >= 1, 2, 'Contém link externo de referência', 'Has an external reference link'),
    c('indexable', !i.noindex, 3, 'Página indexável', 'Page is indexable'),
  ];
}

export function seoScore(i: SeoInput): number {
  const checks = seoChecks(i);
  const total = checks.reduce((s, x) => s + x.weight, 0);
  const got = checks.reduce((s, x) => s + (x.ok ? x.weight : 0), 0);
  return Math.round((got / total) * 100);
}
