import type { MetadataRoute } from 'next';
import { publicEnv } from '@/lib/env';

/**
 * robots.txt — bloqueia somente áreas privadas/sem valor de busca. Páginas com
 * filtros, busca interna e o modo demonstração NÃO são bloqueados aqui: usam meta
 * noindex, que só pode ser lido se o rastreamento for permitido.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/auth/'] }],
    sitemap: `${publicEnv.siteUrl}/sitemap.xml`,
  };
}
