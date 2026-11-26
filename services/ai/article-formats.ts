/** Formatos de artigo gerados por IA (compartilhado entre cliente e servidor, sem dependências). */
export const ARTICLE_FORMATS = ['where-to-watch', 'guide', 'similar'] as const;
export type ArticleFormat = (typeof ARTICLE_FORMATS)[number];

export const FORMAT_LABELS: Record<ArticleFormat, string> = {
  'where-to-watch': 'Onde assistir (guia de disponibilidade)',
  guide: 'Vale a pena assistir? (guia sem spoilers)',
  similar: 'Títulos parecidos (lista de recomendações)',
};
