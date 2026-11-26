import { indexXml, sitemapIndexLocs } from '@/features/seo/sitemaps';

export const revalidate = 21600;

/** Índice de sitemaps segmentados por região e tipo. */
export async function GET() {
  const xml = indexXml(await sitemapIndexLocs());
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400' } });
}
