/**
 * Perfis de autores do blog (E-E-A-T). A página /br/autores/{slug} existe para qualquer
 * autor com artigo publicado; bio, foto e redes aparecem quando preenchidas aqui.
 * Preencha SOMENTE com informações reais (nada inventado).
 *
 * Chave = slug do nome do autor (ex.: "Maria Silva" → "maria-silva").
 */
export interface AuthorProfile {
  bio?: { 'pt-BR'?: string; 'en-US'?: string };
  /** Foto do autor: caminho em /public (ex.: "/authors/nome.jpg") ou URL https. */
  image?: string;
  /** Perfis públicos do autor (Instagram, LinkedIn, X…), usados no JSON-LD sameAs. */
  sameAs?: string[];
}

/** Autor padrão dos rascunhos gerados por IA (quem revisa e assina). Pode ser trocado no editor. */
export const DEFAULT_AUTHOR_NAME = 'Henrique Modesto';

export const AUTHOR_PROFILES: Record<string, AuthorProfile> = {
  'henrique-modesto': {
    bio: {
      'pt-BR':
        'Henrique Modesto é o criador e editor da FilmFlix, um guia independente para descobrir filmes e séries e saber onde assistir legalmente no Brasil. Ele revisa cada guia, resenha e lista do blog antes da publicação, conferindo em quais plataformas de streaming cada título está disponível.',
      'en-US':
        'Henrique Modesto is the creator and editor of FilmFlix, an independent guide to discovering movies and TV shows and finding where to watch them legally. He reviews every guide, review and list on the blog before it is published, checking which streaming services carry each title.',
    },
    image: '/authors/henrique-modesto.jpg',
    sameAs: ['https://www.instagram.com/henriquemodestopro/'],
  },
  // 'seu-nome': {
  //   bio: { 'pt-BR': 'Sua bio real aqui.', 'en-US': 'Your real bio here.' },
  //   image: 'https://…/foto.jpg',
  //   sameAs: ['https://www.instagram.com/…', 'https://www.linkedin.com/in/…'],
  // },
};
