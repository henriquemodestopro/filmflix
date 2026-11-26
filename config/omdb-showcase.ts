/**
 * Seleção FIXA de IDs do IMDb usada apenas no modo OMDb (testes locais), para
 * exibir alguns títulos na homepage. Não é ranking, tendência nem popularidade:
 * a OMDb não oferece listas. Os dados exibidos (título, pôster, nota, sinopse)
 * vêm da própria OMDb. Edite à vontade.
 */
export const OMDB_SHOWCASE_IDS: readonly string[] = [
  'tt0816692', // Interstellar
  'tt0903747', // Breaking Bad
  'tt0317248', // Cidade de Deus
  'tt1375666', // Inception
  'tt4574334', // Stranger Things
  'tt6751668', // Parasite
  'tt0861739', // Tropa de Elite
  'tt0944947', // Game of Thrones
  'tt0133093', // The Matrix
  'tt5753856', // Dark
  'tt0468569', // The Dark Knight
  'tt0110912', // Pulp Fiction
];
