# Google Search Console

Status: ⏳ **não configurado** (requer domínio confirmado e publicado). Nada aqui foi executado.

1. Acesse https://search.google.com/search-console/ → Adicionar propriedade → **Domínio** (`filmflix.com`, após confirmar a compra/titularidade).
2. Copie o registro **TXT** (`google-site-verification=…`) e crie-o no DNS (Cloudflare → DNS → Add record → TXT, nome `@`).
3. Aguarde a propagação e clique em **Verificar**. Não afirme verificação antes de ver a confirmação no painel.
4. Sitemaps → enviar `https://www.filmflix.com/sitemap.xml`.
5. Inspeção de URL: `/br`, `/us`, uma página de filme e uma de série; solicite indexação das principais.
6. Acompanhe: Páginas (indexação), Desempenho (cliques, impressões, CTR, posição, **países**), Core Web Vitals, Melhorias (dados estruturados), Links.
7. Segmente relatórios por diretório (`/br/`, `/us/`) para medir cada mercado.

Observações: o site em modo demonstração é noindex; não envie sitemaps antes de configurar o TMDB e revisar o conteúdo.
