import Image from 'next/image';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AUTHOR_PROFILES } from '@/config/authors';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { authorJsonLd } from '@/lib/seo/jsonld';
import { absoluteUrl, homePath, sectionPath } from '@/lib/paths';
import { slugify } from '@/utils/text';
import { listArticlesByAuthor, listAuthorNames } from '@/repositories/articles';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { ArticleCard } from '@/components/ArticleCard';

export const revalidate = 600;
export function generateStaticParams() {
  return [];
}
type Props = { params: Promise<{ region: string; lang: string; slug: string }> };

async function load(props: Props) {
  const ctx = await resolvePageContext(props.params);
  const { slug } = await props.params;
  const name = (await listAuthorNames()).find((n) => slugify(n) === slug);
  if (!name) notFound();
  const articles = await listArticlesByAuthor(ctx.locale, name);
  if (!articles.length) notFound();
  return { ctx, slug, name, articles, profile: AUTHOR_PROFILES[slug] ?? {} };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { ctx, slug, name, profile } = await load(props);
  const pt = ctx.locale === 'pt-BR';
  const bio = profile.bio?.[ctx.locale === 'pt-BR' ? 'pt-BR' : 'en-US'];
  return buildMetadata({
    title: pt ? `${name}: artigos e guias de onde assistir | FilmFlix` : `${name}: articles and where-to-watch guides | FilmFlix`,
    absoluteTitle: true,
    // Só a 1ª frase da bio: a bio inteira passa de 160 caracteres e seria cortada com "…".
    description: (bio ? bio.split(/(?<=\.)\s/)[0] : undefined) ?? (pt ? `Artigos de ${name} no blog da FilmFlix: guias de onde assistir, resenhas e listas de filmes e séries.` : `Articles by ${name} on the FilmFlix blog: where-to-watch guides, reviews and movie and TV lists.`),
    path: sectionPath(ctx.region.key, 'authors', slug),
    region: ctx.region,
    image: profile.image ? (profile.image.startsWith('/') ? absoluteUrl(profile.image) : profile.image) : null,
  });
}

export default async function AuthorPage(props: Props) {
  const { ctx, slug, name, articles, profile } = await load(props);
  const { t, region, locale } = ctx;
  const r = region.key;
  const pt = locale === 'pt-BR';
  const path = sectionPath(r, 'authors', slug);
  const bio = profile.bio?.[pt ? 'pt-BR' : 'en-US'];
  return (
    <div className="container-ff max-w-5xl py-6">
      <JsonLd data={authorJsonLd({ name, url: path, image: profile.image ? (profile.image.startsWith('/') ? absoluteUrl(profile.image) : profile.image) : undefined, sameAs: profile.sameAs, description: bio, lang: locale })} />
      <Breadcrumbs items={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.blog.title'), href: sectionPath(r, 'blog') }, { name, href: path }]} />
      <header className="mt-6 flex items-center gap-5">
        {profile.image && (
          <div className="relative size-20 shrink-0 overflow-hidden rounded-full bg-card md:size-24">
            <Image src={profile.image} alt={name} fill sizes="96px" className="object-cover" />
          </div>
        )}
        <div>
          <h1 className="text-3xl font-extrabold md:text-4xl">{name}</h1>
          {bio && <p className="mt-2 max-w-2xl text-muted">{bio}</p>}
          {profile.sameAs && profile.sameAs.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-3 text-sm">
              {profile.sameAs.map((u) => (
                <li key={u}><a href={u} target="_blank" rel="me noopener noreferrer" className="underline">{new URL(u).hostname.replace(/^www\./, '')}</a></li>
              ))}
            </ul>
          )}
        </div>
      </header>
      <section aria-labelledby="author-articles" className="mt-10">
        <h2 id="author-articles" className="section-title mb-4">{pt ? `Artigos de ${name}` : `Articles by ${name}`}</h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => <li key={a.id}><ArticleCard article={a} region={r} locale={locale} /></li>)}
        </ul>
      </section>
    </div>
  );
}
