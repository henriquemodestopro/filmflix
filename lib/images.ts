/** URLs de imagens TMDB (tamanhos oficiais), pôsteres da OMDb (CDN Amazon) ou locais de demonstração. */
export type PosterSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'original';
export type BackdropSize = 'w300' | 'w780' | 'w1280' | 'original';
export type LogoSize = 'w45' | 'w92' | 'w154' | 'w185' | 'original';

const TMDB_IMG = 'https://image.tmdb.org/t/p';
const OMDB_IMG = 'https://m.media-amazon.com/images/';
const OMDB_RE = /^https:\/\/m\.media-amazon\.com\/images\/[\w@.,%+/-]+\.jpg$/;

/** Largura aproximada de cada tamanho TMDB, usada para pedir o pôster OMDb adequado. */
function widthOf(size: string): number {
  const m = /^w(\d+)$/.exec(size);
  return m ? Number(m[1]) : 780;
}

export function tmdbImage(path: string | null | undefined, size: PosterSize | BackdropSize | LogoSize | 'w185' | 'h632'): string | null {
  if (!path) return null;
  if (path.startsWith('/demo/')) return path;
  if (path.startsWith(OMDB_IMG)) {
    if (!OMDB_RE.test(path)) return null;
    // A OMDb entrega "..._V1_SX300.jpg"; o CDN aceita outras larguras no mesmo padrão.
    return path.replace(/_SX\d+\.jpg$/, `_SX${Math.min(widthOf(size), 1000)}.jpg`);
  }
  if (!/^\/[\w.-]+$/.test(path)) return null;
  return `${TMDB_IMG}/${size}${path}`;
}

export function isLocalImage(src: string): boolean {
  return src.startsWith('/');
}

/**
 * Imagens que NÃO passam pelo otimizador do Next/Vercel:
 * - demonstração (SVG local);
 * - TMDB: o CDN do TMDB já entrega o tamanho pedido (w92…w1280). Servir direto
 *   evita consumir a cota de "Image Optimization" de planos gratuitos.
 *   Para otimizar via Vercel (AVIF/WebP), defina NEXT_PUBLIC_OPTIMIZE_TMDB_IMAGES=true.
 */
export function skipOptimization(src: string): boolean {
  if (src.startsWith('/demo/')) return true;
  if (src.startsWith(OMDB_IMG)) return true; // testes locais: direto do CDN, sem otimizador
  if (src.startsWith(`${TMDB_IMG}/`)) return process.env.NEXT_PUBLIC_OPTIMIZE_TMDB_IMAGES !== 'true';
  return false;
}
