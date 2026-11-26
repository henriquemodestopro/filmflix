import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { DEFAULT_REGION, getRegion, isRegionKey } from '@/config/regions';
import { isSection, sectionFromSlug, sectionSlug } from '@/config/routes';
import { LOCALE_COOKIE, REGION_COOKIE, isUiLocale, resolveUiLocale } from '@/lib/i18n';

/**
 * Roteamento regional:
 *  - "/" → 308 para /br (padrão) ou 307 para a região preferida salva em cookie. Nunca por IP.
 *  - "/br/" (barra final) → 308 para "/br".
 *  - "/br/filmes/x" → reescrita interna para "/br/{lang}/movies/x" (lang = idioma da UI).
 *  - "/br/movies/x" (slug interno não-canônico) → 301 para "/br/filmes/x".
 *  - Acesso direto ao segmento interno "/br/pt-BR/..." → 301 para a URL pública.
 */
/** Renova a sessão Supabase (cookies) nas áreas autenticadas — padrão recomendado pelo @supabase/ssr. */
async function refreshSession(req: NextRequest): Promise<NextResponse> {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return res;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const c of list) req.cookies.set(c.name, c.value);
        res = NextResponse.next({ request: req });
        for (const c of list) res.cookies.set(c.name, c.value, c.options);
      },
    },
  });
  await supabase.auth.getUser();
  return res;
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // Barra final ("/br/") → URL sem barra, permanente (concentra os sinais de SEO numa única URL).
  if (pathname.length > 1 && pathname.endsWith('/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.replace(/\/+$/, '') || '/';
    return NextResponse.redirect(url, 308);
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return refreshSession(req);
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) {
    // Sem preferência salva (robôs, primeira visita): redirecionamento PERMANENTE e fixo para /br,
    // o mercado principal — nunca por IP. Com preferência de outra região: temporário (307).
    const pref = req.cookies.get(REGION_COOKIE)?.value;
    const url = req.nextUrl.clone();
    if (pref && pref !== DEFAULT_REGION && getRegion(pref)) {
      url.pathname = `/${pref}`;
      return NextResponse.redirect(url, 307);
    }
    url.pathname = `/${DEFAULT_REGION}`;
    return NextResponse.redirect(url, 308);
  }

  const [first, second, ...rest] = segments;
  if (!first || !isRegionKey(first) || !getRegion(first)) return NextResponse.next(); // 404 natural

  // URL com segmento interno de idioma exposto → canônica
  if (second && isUiLocale(second)) {
    const url = req.nextUrl.clone();
    const [sec, ...tail] = rest;
    const pub = sec && isSection(sec) ? sectionSlug(first, sec) : sec;
    url.pathname = '/' + [first, pub, ...tail].filter(Boolean).join('/');
    return NextResponse.redirect(url, 301);
  }

  // Slug interno usado em região cujo slug público é diferente → 301
  if (second && isSection(second) && sectionSlug(first, second) !== second && !sectionFromSlug(first, second)) {
    const url = req.nextUrl.clone();
    url.pathname = '/' + [first, sectionSlug(first, second), ...rest].join('/');
    return NextResponse.redirect(url, 301);
  }

  const lang = resolveUiLocale(first, req.cookies.get(LOCALE_COOKIE)?.value);
  const internalSection = second ? sectionFromSlug(first, second) : null;
  if (second && !internalSection) {
    // Segmento desconhecido: deixa cair no 404 da aplicação
    const url = req.nextUrl.clone();
    url.pathname = '/' + [first, lang, 'not-found-route'].join('/');
    url.search = search;
    return NextResponse.rewrite(url);
  }
  const url = req.nextUrl.clone();
  url.pathname = '/' + [first, lang, internalSection, ...rest].filter(Boolean).join('/');
  const res = NextResponse.rewrite(url);
  res.headers.set('Vary', 'Cookie');
  res.headers.set('Content-Language', lang);
  return res;
}

export const config = {
  matcher: [
    // Ignora API, assets, admin, auth, sitemaps e arquivos com extensão
    '/((?!api|auth|_next|sitemaps|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest|sw\\.js|offline\\.html|.*\\.[a-zA-Z0-9]+$).*)',
  ],
};
