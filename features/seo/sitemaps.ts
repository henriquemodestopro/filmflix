import 'server-only';
import { enabledRegions, REGIONS, type RegionKey } from '@/config/regions';
import { SECTIONS, type Section } from '@/config/routes';
import { INFO_PAGES } from '@/content/institutional';
import { isDemoMode } from '@/lib/env.server';
import { resolveUiLocale } from '@/lib/i18n';
import { absoluteUrl, articlePath, genrePath, homePath, providerPath, sectionPath, titlePath } from '@/lib/paths';
import { getCatalog } from '@/services/catalog';
import { listPublishedTitleIds } from '@/repositories/titles';
import { listPublishedArticles } from '@/repositories/articles';
import type { MediaType } from '@/types/catalog';
import { escapeXml, slugify } from '@/utils/text';

export const URLS_PER_FILE = 5000; // bem abaixo do limite de 50.000 URLs / 50 MB

export interface SitemapUrl {
  loc: string;
  lastmod?: string;
}

export function urlsetXml(urls: SitemapUrl[]): string {
  const body = urls
    .map((u) => `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${escapeXml(u.lastmod.slice(0, 10))}</lastmod>` : ''}</url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function indexXml(locs: string[]): string {
  const body = locs.map((l) => `  <sitemap><loc>${escapeXml(l)}</loc></sitemap>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

/** Páginas estáticas indexáveis (sem busca, conta, listas pessoais). */
const STATIC_SECTIONS: Section[] = ['movies', 'tv', 'new', 'popular', 'top-10', 'genres', 'providers', 'free', ...INFO_PAGES];

/** Listas da TMDB usadas para cobrir o catálogo quando o banco curado não tem títulos suficientes. */
const TMDB_PAGES = 25; // até ~500 títulos por lista (populares, mais bem avaliados, em alta)

async function titleUrls(region: RegionKey, type: MediaType): Promise<SitemapUrl[]> {
  const lang = resolveUiLocale(region, null);
  const out = new Map<number, SitemapUrl>();
  // 1) Banco curado (somente publicados — RLS), com a data real da última atualização.
  const fromDb = (await listPublishedTitleIds(type, 0, 50_000)) ?? [];
  for (const t of fromDb) {
    const name = t.title_translations.find((x) => x.locale === lang)?.title ?? t.original_title;
    out.set(t.tmdb_id, { loc: absoluteUrl(titlePath(region, type, name, t.tmdb_id)), lastmod: t.updated_at });
  }
  // 2) Complemento: populares, mais bem avaliados e em alta na TMDB (sem lastmod — não inventamos datas).
  const ctx = { region: REGIONS[region], language: lang };
  const c = getCatalog();
  const pages = Array.from({ length: TMDB_PAGES }, (_, i) => i + 1);
  const untranslated: number[] = [];
  for (let i = 0; i < pages.length; i += 5) {
    const batch = pages.slice(i, i + 5);
    const results = await Promise.all(
      batch.flatMap((p) => [c.popular(type, ctx, p), c.topRated(type, ctx, p), p <= 5 ? c.trending(type, 'week', ctx, p) : null]),
    );
    for (const r of results) {
      if (!r?.ok) continue;
      for (const t of r.data.results) {
        if (!out.has(t.id) && t.overview) {
          out.set(t.id, { loc: absoluteUrl(titlePath(region, type, t.title, t.id)) });
          if (t.title === t.originalTitle) untranslated.push(t.id);
        }
      }
    }
  }
  // As listas da TMDB às vezes trazem o nome original ("The Simpsons") enquanto a página usa o
  // nome traduzido ("Os Simpsons"): o link do sitemap redirecionaria (308). Confere esses casos.
  if (!lang.startsWith('en')) {
    const ids = untranslated.slice(0, 120);
    for (let i = 0; i < ids.length; i += 6) {
      const res = await Promise.all(ids.slice(i, i + 6).map((id) => c.details(type, id, ctx).catch(() => null)));
      for (const d of res) {
        if (d?.ok && d.data.title) out.set(d.data.id, { loc: absoluteUrl(titlePath(region, type, d.data.title, d.data.id)) });
      }
    }
  }
  return [...out.values()];
}
export async function sitemapIndexLocs(): Promise<string[]> {
  if (isDemoMode()) return []; // modo demonstração é noindex: nada a enviar
  const locs: string[] = [];
  for (const r of enabledRegions()) {
    locs.push(absoluteUrl(`/sitemaps/${r.key}/pages.xml`));
    for (const type of ['movies', 'tv'] as const) {
      const n = Math.max(1, Math.ceil((await titleUrls(r.key, type === 'movies' ? 'movie' : 'tv')).length / URLS_PER_FILE));
      for (let i = 1; i <= n; i++) locs.push(absoluteUrl(`/sitemaps/${r.key}/${type}-${i}.xml`));
    }
    const arts = await listPublishedArticles(resolveUiLocale(r.key, null), 1);
    if (arts.items.length) locs.push(absoluteUrl(`/sitemaps/${r.key}/articles-1.xml`));
  }
  return locs;
}

export async function sitemapFile(region: RegionKey, file: string): Promise<SitemapUrl[] | null> {
  if (isDemoMode()) return null;
  const m = /^(pages|movies|tv|articles)(?:-(\d{1,4}))?\.xml$/.exec(file);
  if (!m) return null;
  const kind = m[1]!;
  const page = Number(m[2] ?? 1);
  const lang = resolveUiLocale(region, null);
  if (kind === 'pages') {
    if (m[2]) return null;
    const ctx = { region: REGIONS[region], language: lang };
    const [genres, providers] = await Promise.all([getCatalog().genres('movie', ctx), getCatalog().providers('movie', ctx)]);
    // Listas dinâmicas (em alta, lançamentos, populares, gênero, plataforma) são regeradas ao longo do dia,
    // então a data de hoje é a real. Páginas institucionais ficam sem lastmod (não inventamos datas).
    const today = new Date().toISOString().slice(0, 10);
    const dynamic = new Set<Section>(['movies', 'tv', 'new', 'popular', 'top-10', 'genres', 'providers', 'free']);
    return [
      { loc: absoluteUrl(homePath(region)), lastmod: today },
      ...STATIC_SECTIONS.filter((s) => SECTIONS.includes(s)).map((s) => ({ loc: absoluteUrl(sectionPath(region, s)), ...(dynamic.has(s) ? { lastmod: today } : {}) })),
      ...(genres.ok ? genres.data.map((g) => ({ loc: absoluteUrl(genrePath(region, g.name, g.id)), lastmod: today })) : []),
      ...(providers.ok ? providers.data.slice(0, 60).map((p) => ({ loc: absoluteUrl(providerPath(region, p.name, p.id)), lastmod: today })) : []),
    ];
  }
  if (kind === 'articles') {
    const res = await listPublishedArticles(lang, URLS_PER_FILE, (page - 1) * URLS_PER_FILE);
    const items: SitemapUrl[] = res.items.map((a) => ({ loc: absoluteUrl(articlePath(region, a.slug)), lastmod: a.updatedAt }));
    if (items.length && page === 1) {
      items.unshift({ loc: absoluteUrl(sectionPath(region, 'blog')), lastmod: items[0]!.lastmod });
      // Páginas de autor (E-E-A-T), com a data do artigo mais recente de cada um.
      const latest = new Map<string, string>();
      for (const a of res.items) if (!latest.has(a.author) || latest.get(a.author)! < a.updatedAt) latest.set(a.author, a.updatedAt);
      for (const [author, lastmod] of latest) items.push({ loc: absoluteUrl(sectionPath(region, 'authors', slugify(author))), lastmod });
    }
    return items.length ? items : null;
  }
  const all = await titleUrls(region, kind === 'movies' ? 'movie' : 'tv');
  const slice = all.slice((page - 1) * URLS_PER_FILE, page * URLS_PER_FILE);
  return slice.length || page === 1 ? slice : null;
}
