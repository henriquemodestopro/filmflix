// Config em JavaScript puro (.mjs): servidores com Linux antigo (ex.: hospedagem compartilhada
// da Hostinger) não conseguem compilar um next.config.ts no build.

const isDev = process.env.NODE_ENV !== 'production';
const supabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : '';
  } catch {
    return '';
  }
})();

/**
 * CSP: 'unsafe-inline' em script-src é necessário para os scripts inline do Next
 * sem nonce (nonce forçaria renderização dinâmica em todas as páginas e
 * desativaria ISR). Ver docs/SECURITY.md para a troca por nonce/hashes.
 */
const csp = [
  "default-src 'self'",
  // Google Tag Manager: tags do Google (GA4) e o modo de pré-visualização (Tag Assistant).
  // Tags de terceiros adicionadas no GTM (Meta Pixel, Hotjar…) precisam ter o domínio incluído aqui.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://www.googletagmanager.com https://tagassistant.google.com https://pagead2.googlesyndication.com https://*.adtrafficquality.google`,
  "style-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://tagassistant.google.com",
  "img-src 'self' data: blob: https://image.tmdb.org https://m.media-amazon.com https://i.ytimg.com https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://ssl.gstatic.com https://www.gstatic.com https://*.googlesyndication.com https://*.supabase.co",
  "font-src 'self' https://fonts.gstatic.com",
  `connect-src 'self' ${supabaseOrigin} https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://pagead2.googlesyndication.com https://*.adtrafficquality.google`.replace(/\s+/g, ' '),
  'frame-src https://www.youtube-nocookie.com https://www.googletagmanager.com https://tagassistant.google.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.adtrafficquality.google',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/**
 * Domínio de produção da Netlify (variável URL, disponível só no build/servidor),
 * exposto como pública para servir de fallback a NEXT_PUBLIC_SITE_URL (lib/env.ts).
 * Somente no contexto "production": previews nunca viram canonical.
 */
const netlifyProductionUrl = process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production' ? (process.env.URL ?? '') : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_NETLIFY_PRODUCTION_URL: netlifyProductionUrl,
  },
  poweredByHeader: false,
  experimental: {
    globalNotFound: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'image.tmdb.org', pathname: '/t/p/**' },
      // Pôsteres da OMDb (modo de testes locais)
      { protocol: 'https', hostname: 'm.media-amazon.com', pathname: '/images/**' },
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
  async redirects() {
    return [
      // www.filmflix.sbs (e qualquer www.) → domínio sem www, permanente: uma única versão do site para o Google.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www\\.(?<apex>.+)' }],
        destination: 'https://:apex/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Service-Worker-Allowed', value: '/' }] },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    ];
  },
};

export default nextConfig;
