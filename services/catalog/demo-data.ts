/**
 * DADOS DE DEMONSTRAÇÃO — TOTALMENTE FICTÍCIOS.
 * Usados apenas quando TMDB_API_TOKEN não está configurado. Não representam
 * filmes, séries, plataformas, notas ou preços reais. O site exibe um aviso
 * "Modo demonstração" e marca todas as páginas como noindex nesse modo.
 */
import type { MediaType } from '@/types/catalog';

export interface DemoTitle {
  id: number;
  type: MediaType;
  title: { 'pt-BR': string; 'en-US': string };
  overview: { 'pt-BR': string; 'en-US': string };
  year: number;
  runtime: number;
  rating: number;
  genreIds: number[];
  providers: { id: number; kind: 'subscription' | 'free' | 'ads' | 'rent' | 'buy' }[];
  seasons?: number;
}

export const DEMO_GENRES: { id: number; 'pt-BR': string; 'en-US': string }[] = [
  { id: 9001, 'pt-BR': 'Ação', 'en-US': 'Action' },
  { id: 9002, 'pt-BR': 'Drama', 'en-US': 'Drama' },
  { id: 9003, 'pt-BR': 'Ficção científica', 'en-US': 'Science Fiction' },
  { id: 9004, 'pt-BR': 'Comédia', 'en-US': 'Comedy' },
  { id: 9005, 'pt-BR': 'Suspense', 'en-US': 'Thriller' },
  { id: 9006, 'pt-BR': 'Animação', 'en-US': 'Animation' },
  { id: 9007, 'pt-BR': 'Documentário', 'en-US': 'Documentary' },
];

/** Plataformas fictícias de demonstração (sem logos de marcas reais). */
export const DEMO_PROVIDERS = [
  { id: 901, name: 'DemoStream' },
  { id: 902, name: 'DemoPlay' },
  { id: 903, name: 'DemoTV Free' },
  { id: 904, name: 'DemoStore' },
];

const t = (pt: string, en: string) => ({ 'pt-BR': pt, 'en-US': en });

export const DEMO_TITLES: DemoTitle[] = [
  { id: 900001, type: 'movie', title: t('Horizonte de Vidro', 'Glass Horizon'), overview: t('Uma engenheira descobre que a cidade flutuante onde vive está prestes a cair.', 'An engineer learns that her floating city is about to fall.'), year: 2025, runtime: 128, rating: 7.8, genreIds: [9003, 9002], providers: [{ id: 901, kind: 'subscription' }, { id: 904, kind: 'rent' }] },
  { id: 900002, type: 'movie', title: t('Último Trem para Aurora', 'Last Train to Aurora'), overview: t('Passageiros de um trem noturno percebem que a viagem não tem fim.', 'Night-train passengers realize the journey never ends.'), year: 2024, runtime: 112, rating: 7.1, genreIds: [9005], providers: [{ id: 902, kind: 'subscription' }] },
  { id: 900003, type: 'movie', title: t('Os Cartógrafos', 'The Cartographers'), overview: t('Dois irmãos mapeiam uma ilha que muda de forma a cada maré.', 'Two siblings map an island that changes shape with every tide.'), year: 2023, runtime: 104, rating: 6.9, genreIds: [9002], providers: [{ id: 903, kind: 'ads' }] },
  { id: 900004, type: 'movie', title: t('Pressão Máxima', 'Maximum Pressure'), overview: t('Uma mergulhadora de resgate enfrenta uma tempestade em alto-mar.', 'A rescue diver faces a storm on the open sea.'), year: 2025, runtime: 118, rating: 6.4, genreIds: [9001, 9005], providers: [{ id: 904, kind: 'buy' }, { id: 904, kind: 'rent' }] },
  { id: 900005, type: 'movie', title: t('Pequenos Gigantes', 'Little Giants'), overview: t('Robôs de brinquedo ganham vida para salvar a feira de ciências.', 'Toy robots come alive to save the science fair.'), year: 2024, runtime: 95, rating: 7.4, genreIds: [9006, 9004], providers: [{ id: 901, kind: 'subscription' }] },
  { id: 900006, type: 'movie', title: t('Som do Silêncio Urbano', 'Sound of Urban Silence'), overview: t('Documentário fictício sobre uma cidade que proibiu buzinas.', 'A fictional documentary about a city that banned car horns.'), year: 2022, runtime: 88, rating: 7.9, genreIds: [9007], providers: [{ id: 903, kind: 'free' }] },
  { id: 900007, type: 'movie', title: t('Casamento em Marte', 'Wedding on Mars'), overview: t('Uma comédia sobre o primeiro casamento interplanetário.', 'A comedy about the first interplanetary wedding.'), year: 2025, runtime: 101, rating: 6.2, genreIds: [9004, 9003], providers: [] },
  { id: 900008, type: 'movie', title: t('Fronteira Âmbar', 'Amber Frontier'), overview: t('Um mensageiro atravessa um deserto disputado por três reinos.', 'A courier crosses a desert claimed by three kingdoms.'), year: 2021, runtime: 134, rating: 7.6, genreIds: [9001, 9002], providers: [{ id: 902, kind: 'subscription' }, { id: 904, kind: 'buy' }] },
  { id: 900009, type: 'movie', title: t('A Biblioteca Submersa', 'The Sunken Library'), overview: t('Arqueólogos encontram livros secos no fundo de um lago.', 'Archaeologists find dry books at the bottom of a lake.'), year: 2026, runtime: 109, rating: 7.0, genreIds: [9005, 9003], providers: [{ id: 901, kind: 'subscription' }] },
  { id: 900010, type: 'movie', title: t('Vento Norte', 'North Wind'), overview: t('Uma família de pescadores enfrenta o inverno mais longo do século.', 'A fishing family faces the longest winter of the century.'), year: 2020, runtime: 121, rating: 8.1, genreIds: [9002], providers: [{ id: 903, kind: 'ads' }, { id: 902, kind: 'subscription' }] },
  { id: 900101, type: 'tv', title: t('Distrito 9 Luas', 'Nine Moons District'), overview: t('Detetives investigam crimes em uma colônia lunar.', 'Detectives solve crimes in a lunar colony.'), year: 2024, runtime: 48, rating: 8.0, genreIds: [9003, 9005], providers: [{ id: 901, kind: 'subscription' }], seasons: 2 },
  { id: 900102, type: 'tv', title: t('Cozinha de Família', 'Family Kitchen'), overview: t('Três gerações tentam salvar o restaurante da avó.', 'Three generations try to save grandma\'s restaurant.'), year: 2023, runtime: 32, rating: 7.3, genreIds: [9004, 9002], providers: [{ id: 902, kind: 'subscription' }], seasons: 3 },
  { id: 900103, type: 'tv', title: t('Sinal Perdido', 'Lost Signal'), overview: t('Uma rádio comunitária capta transmissões do futuro.', 'A community radio picks up broadcasts from the future.'), year: 2025, runtime: 52, rating: 7.7, genreIds: [9005, 9003], providers: [{ id: 903, kind: 'free' }], seasons: 1 },
  { id: 900104, type: 'tv', title: t('Ligas Menores', 'Minor Leagues'), overview: t('Os bastidores de um time de futebol da quarta divisão.', 'Behind the scenes of a fourth-division football club.'), year: 2022, runtime: 40, rating: 6.8, genreIds: [9007, 9004], providers: [], seasons: 2 },
  { id: 900105, type: 'tv', title: t('Corte Final', 'Final Cut'), overview: t('Uma editora de cinema reconstrói um filme desaparecido.', 'A film editor reconstructs a lost movie.'), year: 2026, runtime: 45, rating: 7.5, genreIds: [9002, 9005], providers: [{ id: 901, kind: 'subscription' }, { id: 904, kind: 'buy' }], seasons: 1 },
  { id: 900106, type: 'tv', title: t('Planeta Quintal', 'Backyard Planet'), overview: t('Animação sobre insetos exploradores em um jardim gigante.', 'An animation about explorer insects in a giant garden.'), year: 2024, runtime: 22, rating: 7.9, genreIds: [9006], providers: [{ id: 903, kind: 'ads' }], seasons: 2 },
];
