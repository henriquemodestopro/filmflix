import type { NextRequest } from 'next/server';
import { publicEnv } from '@/lib/env';

const INTERNAL_HOST = /^(0\.0\.0\.0|127\.0\.0\.1|localhost|\[::1?\])(:\d+)?$/i;

/**
 * Origem PÚBLICA da requisição (ex.: https://filmflix.sbs).
 * Atrás de proxy (Hostinger, Netlify) `req.nextUrl.origin` pode ser o endereço interno
 * do servidor (http://0.0.0.0:3000); por isso usamos os cabeçalhos X-Forwarded-* e, se
 * ainda for interno, o NEXT_PUBLIC_SITE_URL.
 */
export function publicOrigin(req: NextRequest): string {
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0]!.trim();
  // Host público sem X-Forwarded-Proto: assume HTTPS (o servidor interno fala HTTP, o visitante não).
  const proto = (req.headers.get('x-forwarded-proto') ?? '').split(',')[0]!.trim();
  if (host && !INTERNAL_HOST.test(host)) return `${proto === 'http' ? 'http' : 'https'}://${host}`;
  if (!INTERNAL_HOST.test(req.nextUrl.host)) return req.nextUrl.origin;
  return publicEnv.siteUrl;
}

/** O cabeçalho Origin pertence a este site? (proteção CSRF em rotas que mudam dados) */
export function isSameSiteOrigin(req: NextRequest, origin: string | null): boolean {
  if (!origin) return false;
  const allowed = new Set([publicOrigin(req), req.nextUrl.origin, publicEnv.siteUrl.replace(/\/+$/, '')]);
  return allowed.has(origin);
}
