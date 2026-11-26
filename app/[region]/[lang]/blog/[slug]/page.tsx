import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AUTHOR_PROFILES } from '@/config/authors';
import { slugify } from '@/utils/text';
import { notFound, permanentRedirect } from 'next/navigation';
import { enabledRegions } from '@/config/regions';
import { resolveUiLocale } from '@/lib/i18n';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata, fitTitle } from '@/lib/seo/metadata';
import { articleJsonLd } from '@/lib/seo/jsonld';
import { articlePath, homePath, sectionPath } from '@/lib/paths';
import { publicEnv } from '@/lib/env';
import { renderMarkdown } from '@/lib/markdown';
import { getPublishedArticle } from '@/repositories/articles';
import { getRedirect } from '@/repositories/seo';
import { adFor, getActiveAds } from '@/repositories/ads';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { AdSlot } from '@/components/AdSlot';
import { formatDate } from '@/utils/format';

export const revalidate = 300;
export function generateStaticParams() {
  return [];
}
type Props = { params: Promise<{ region: string; lang: string; slug: string }> };

async function load(props: Props) {
  const ctx = await resolvePageContext(props.params);
  const { slug } = await props.params;
  const article = await getPublishedArticle(ctx.locale, slug);
  if (!article) {
    // Slug antigo gerenciado no painel SEO → 301
    const r = await getRedirect(articlePath(ctx.region.key, slug));
    if (r) permanentRedirect(r.to);
    notFound();
  }
  return { ctx, article };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { ctx, article } = await load(props);
  const path = articlePath(ctx.region.key, article.slug);
  return buildMetadata({
    // A marca " | FilmFlix" só entra se couber em 60 caracteres (senão o Google corta o título).
    title: fitTitle(article.metaTitle ?? article.title, publicEnv.siteName),
    absoluteTitle: true,
    description: article.metaDescription ?? article.excerpt,
    path,
    region: ctx.region,
    // hreflang somente para traduções publicadas na língua padrão de cada região
    alternates: (r) => {
      const reg = enabledRegions().find((x) => x.key === r);
      const slug = reg ? article.translations[resolveUiLocale(reg.key, null)] : undefined;
      return slug ? articlePath(r, slug) : null;
    },
    image: article.coverUrl,
    type: 'article',
    noindex: article.noindex,
  });
}

export default async function ArticlePage(props: Props) {
  const { ctx, article } = await load(props);
  const { t, region, locale } = ctx;
  const r = region.key;
  const path = articlePath(r, article.slug);
  const ads = await getActiveAds(r, 'article');
  const inArticle = adFor(ads, 'article');
  const html = renderMarkdown(article.bodyMarkdown, new URL(publicEnv.siteUrl).host);
  const authorSlug = slugify(article.author);
  const authorPath = sectionPath(r, 'authors', authorSlug);
  return (
    <article className="container-ff max-w-3xl py-6">
      <JsonLd
        data={articleJsonLd({
          title: article.title,
          description: article.metaDescription ?? article.excerpt,
          url: path,
          image: article.coverUrl,
          datePublished: article.publishedAt,
          dateModified: article.updatedAt,
          author: article.author,
          authorUrl: authorPath,
          authorSameAs: AUTHOR_PROFILES[authorSlug]?.sameAs,
          lang: locale,
        })}
      />
      <Breadcrumbs items={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.blog.title'), href: sectionPath(r, 'blog') }, { name: article.title, href: path }]} />
      <header className="mt-6">
        <h1 className="text-3xl font-extrabold leading-tight md:text-5xl">{article.title}</h1>
        {article.excerpt && <p className="mt-3 text-lg text-muted">{article.excerpt}</p>}
        <p className="mt-4 text-sm text-muted">
          <Link href={authorPath} rel="author" className="underline hover:text-white">{t('pages.blog.by', { author: article.author })}</Link> ·{' '}
          <time dateTime={article.publishedAt}>{t('pages.blog.published', { date: formatDate(article.publishedAt, locale) ?? '' })}</time>
          {article.updatedAt > article.publishedAt && (
            <> · <time dateTime={article.updatedAt}>{t('pages.blog.updated', { date: formatDate(article.updatedAt, locale) ?? '' })}</time></>
          )}
        </p>
      </header>
      {article.coverUrl && (
        <div className="relative mt-6 aspect-video overflow-hidden rounded-xl bg-bg-2">
          <Image src={article.coverUrl} alt={article.coverAlt ?? ''} fill priority sizes="(min-width:768px) 768px, 100vw" className="object-cover" />
        </div>
      )}
      <div className="prose-ff mt-8" dangerouslySetInnerHTML={{ __html: html }} />
      {inArticle && <AdSlot placement="article" slotId={inArticle.slotId} device={inArticle.device} />}
      {article.tags.length > 0 && (
        <ul className="mt-8 flex flex-wrap gap-2" aria-label="Tags">
          {article.tags.map((tag) => <li key={tag} className="chip">#{tag}</li>)}
        </ul>
      )}
    </article>
  );
}
