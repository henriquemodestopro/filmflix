/** Formatos de artigo gerados por IA (compartilhado entre cliente e servidor, sem dependências). */
export const ARTICLE_FORMATS = ['review', 'where-to-watch', 'guide', 'similar', 'free', 'dubbed', 'cast', 'how-long', 'parents-guide'] as const;
export type ArticleFormat = (typeof ARTICLE_FORMATS)[number];

export const FORMAT_LABELS: Record<ArticleFormat, string> = {
  review: 'Resenha + onde assistir',
  'where-to-watch': 'Onde assistir (guia de disponibilidade)',
  guide: 'Vale a pena assistir? (guia sem spoilers)',
  similar: 'Títulos parecidos (lista de recomendações)',
  free: 'Assistir grátis (só opções legais: grátis com anúncios, teste)',
  dubbed: 'Assistir dublado (onde tem e como trocar o áudio)',
  cast: 'Elenco e personagens',
  'how-long': 'Duração do filme / quantas temporadas tem a série',
  'parents-guide': 'Classificação indicativa (é para crianças?)',
};

const KEYWORDS: Record<'pt-BR' | 'en-US', Record<ArticleFormat, (t: string, type: 'movie' | 'tv') => string>> = {
  'pt-BR': {
    // Frase natural de escrever no texto ("nesta resenha de interestelar"), ajuda a densidade sem forçar.
    review: (t) => `resenha de ${t}`,
    'where-to-watch': (t) => `onde assistir ${t}`,
    guide: (t) => `vale a pena assistir ${t}`,
    similar: (t, type) => (type === 'tv' ? `séries parecidas com ${t}` : `filmes parecidos com ${t}`),
    free: (t) => `assistir ${t} grátis`,
    dubbed: (t) => `assistir ${t} dublado`,
    cast: (t) => `elenco de ${t}`,
    'how-long': (t, type) => (type === 'tv' ? `quantas temporadas tem ${t}` : `duração do filme ${t}`),
    'parents-guide': (t) => `classificação indicativa de ${t}`,
  },
  'en-US': {
    review: (t) => `${t} review`,
    'where-to-watch': (t) => `where to watch ${t}`,
    guide: (t) => `is ${t} worth watching`,
    similar: (t, type) => `${type === 'tv' ? 'shows' : 'movies'} like ${t}`,
    free: (t) => `watch ${t} for free`,
    dubbed: (t) => `where to watch ${t} dubbed`,
    cast: (t) => `${t} cast`,
    'how-long': (t, type) => (type === 'tv' ? `how many seasons of ${t}` : `how long is ${t}`),
    'parents-guide': (t) => `${t} age rating`,
  },
};

/**
 * Tamanhos de artigo oferecidos no painel (palavras no corpo). O AdSense não exige um mínimo
 * oficial; avalia valor e originalidade. 800–1.500 palavras úteis é a faixa mais segura.
 */
export const WORD_TARGETS = [800, 1500, 2500, 3500] as const;
export const DEFAULT_TARGET_WORDS = 1500;

/** Palavra-chave sugerida: como as pessoas pesquisam, em minúsculas, sem pontuação, até 70 caracteres. */
export function suggestKeyword(format: ArticleFormat, title: string, type: 'movie' | 'tv', locale: 'pt-BR' | 'en-US'): string {
  const clean = title.toLowerCase().replace(/[:;!?¿¡"“”()[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  return KEYWORDS[locale][format](clean, type).slice(0, 70).trim();
}
