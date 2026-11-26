import { getRegion } from '@/config/regions';
import { sitemapFile, urlsetXml } from '@/features/seo/sitemaps';

export const revalidate = 21600;

export async function GET(_req: Request, { params }: { params: Promise<{ region: string; file: string }> }) {
  const { region: r, file } = await params;
  const region = getRegion(r);
  if (!region) return new Response('Not found', { status: 404 });
  const urls = await sitemapFile(region.key, file);
  if (!urls) return new Response('Not found', { status: 404 });
  return new Response(urlsetXml(urls), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400' },
  });
}
