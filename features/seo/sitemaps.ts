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
import { escapeXml } from '@/utils/text';

export const URLS_PER_FILE = 5000; // bem abaixo do limite de 50.000 URLs / 50 MB
const TMDB_FALLBACK_PAGES = 8; // ~160 títulos populares + ~160 mais bem avaliados por tipo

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

async function titleUrls(region: RegionKey, type: MediaType): Promise<SitemapUrl[]> {
  const lang = resolveUiLocale(region, null);
  // 1) Banco curado (somente publicados — RLS)
  const fromDb = await listPublishedTitleIds(type, 0, 50_000);
  if (fromDb && fromDb.length > 0) {
    return fromDb.map((t) => {
      const name = t.title_translations.find((x) => x.locale === lang)?.title ?? t.original_title;
      return { loc: absoluteUrl(titlePath(region, type, name, t.tmdb_id)), lastmod: t.updated_at };
    });
  }
  // 2) Sem banco: títulos populares/mais bem avaliados da TMDB (sem lastmod — não inventamos datas)
  const ctx = { region: REGIONS[region], language: lang };
  const c = getCatalog();
  const seen = new Map<number, string>();
  for (let p = 1; p <= TMDB_FALLBACK_PAGES; p++) {
    const [pop, top] = await Promise.all([c.popular(type, ctx, p), c.topRated(type, ctx, p)]);
    for (const r of [pop, top]) if (r.ok) for (const t of r.data.results) if (!seen.has(t.id)) seen.set(t.id, t.title);
  }
  return [...seen].map(([id, title]) => ({ loc: absoluteUrl(titlePath(region, type, title, id)) }));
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
    return [
      { loc: absoluteUrl(homePath(region)) },
      ...STATIC_SECTIONS.filter((s) => SECTIONS.includes(s)).map((s) => ({ loc: absoluteUrl(sectionPath(region, s)) })),
      ...(genres.ok ? genres.data.map((g) => ({ loc: absoluteUrl(genrePath(region, g.name, g.id)) })) : []),
      ...(providers.ok ? providers.data.slice(0, 60).map((p) => ({ loc: absoluteUrl(providerPath(region, p.name, p.id)) })) : []),
    ];
  }
  if (kind === 'articles') {
    const res = await listPublishedArticles(lang, URLS_PER_FILE, (page - 1) * URLS_PER_FILE);
    const items = res.items.map((a) => ({ loc: absoluteUrl(articlePath(region, a.slug)), lastmod: a.updatedAt }));
    if (items.length) items.unshift({ loc: absoluteUrl(sectionPath(region, 'blog')), lastmod: items[0]!.lastmod });
    return items.length ? items : null;
  }
  const all = await titleUrls(region, kind === 'movies' ? 'movie' : 'tv');
  const slice = all.slice((page - 1) * URLS_PER_FILE, page * URLS_PER_FILE);
  return slice.length || page === 1 ? slice : null;
}
