# OMDb — testes locais não comerciais

A OMDb (https://www.omdbapi.com/) permite testar o FilmFlix com dados reais **sem** token TMDB.
É só para desenvolvimento local. Não cadastre `OMDB_API_KEY` na Netlify/Vercel nem publique o site neste modo.

## 1. Obter a chave
1. Acesse https://www.omdbapi.com/apikey.aspx, escolha o plano **FREE** e informe seu e-mail.
2. Ative a chave pelo link recebido por e-mail.
3. Abra `.env.local` (na raiz do projeto) e preencha a linha:
   ```dotenv
   OMDB_API_KEY=sua_chave_aqui
   ```
   Não cole a chave em chats, issues ou commits. O `.env.local` é ignorado pelo Git.
4. Reinicie o servidor: `npm run dev` → http://localhost:3000/br

## 2. Qual fonte é usada
| `TMDB_API_TOKEN` | `OMDB_API_KEY` | Catálogo |
|---|---|---|
| preenchido | qualquer | TMDB (completo) |
| vazio | preenchido | **OMDb (teste local)** — banner amarelo identifica o modo |
| vazio | vazio | Demonstração com dados fictícios |

Em todos os modos sem TMDB o site fica `noindex`, sem sitemap e sem sincronização.

## 3. O que a OMDb fornece
Busca de filmes e séries (autocomplete e página de busca), página do título, pôster, sinopse (em inglês),
ano, duração, nota IMDb (com fonte), Rotten Tomatoes e Metacritic quando a OMDb os retorna, direção, elenco principal (nomes),
países, gêneros (traduzidos para PT), classificação indicativa americana (somente na região US),
temporadas e episódios (título, data e nota IMDb).

## 4. O que a OMDb NÃO fornece (nada é inventado)
- **Disponibilidade em streaming, preços e links.** "Onde assistir" mostra "Fonte de disponibilidade não configurada".
- Listas: em alta, populares, lançamentos, Top 10 e gratuitos.
- Navegação por plataforma e filtros de plataforma/modalidade/país/idioma. Filmes, Séries e Gêneros funcionam só com os títulos importados.
- Trailers, imagens de fundo (por isso não há hero na homepage), fotos do elenco, recomendações e títulos relacionados.

Com títulos importados pelo painel (**Admin → Importar filmes e séries**, ver `docs/OMDB_IMPORT.md`), a homepage
e as páginas de Filmes, Séries e Gêneros passam a exibi-los, organizados por tipo, gênero e nota IMDb.
Sem nenhum título importado, a homepage mostra uma **seleção fixa** (`config/omdb-showcase.ts`), identificada como tal.

## 5. Limites e cuidados
- O plano gratuito tem limite diário de requisições. As respostas ficam em cache por 24h (detalhes) e 6h (busca).
- A busca usa o título em inglês/original: "Interstellar" funciona, "Interestelar" não.
- Os IDs das páginas são a parte numérica do ID IMDb (`/br/filmes/interstellar-816692` → `tt0816692`). Itens salvos em "Minha lista" neste modo não correspondem aos IDs TMDB usados depois.
- Uso comercial exige plano pago da OMDb e revisão dos termos. Para lançar o site, use o TMDB (`docs/TMDB_SETUP.md`).

## 6. Testes
- Unitários (sem rede): `npx vitest run tests/unit/omdb.test.ts`
- Bundle sem segredos: `npm run build && npm run test:secrets`
