# GitHub — repositório privado `filmflix`

> Nunca cole tokens ou senhas no chat, no código ou em issues. A autenticação é feita no navegador ou no gerenciador de credenciais do Windows.

## 1. Autenticação (escolha UMA opção)

### Opção A — GitHub CLI (recomendada: cria o repositório pelo terminal)
1. Instale: `winget install --id GitHub.cli -e` e **feche e reabra** o terminal.
2. Faça login no navegador:
   ```bash
   gh auth login --hostname github.com --git-protocol https --web
   ```
   O terminal mostra um código de 8 caracteres e abre `https://github.com/login/device`. Cole o código, autorize e volte ao terminal.
3. Confira: `gh auth status` deve mostrar “Logged in to github.com”.
4. `gh auth setup-git` faz o `git push` usar essa mesma autenticação.

### Opção B — Pelo site + Git Credential Manager (já vem com o Git para Windows)
1. Crie o repositório em https://github.com/new: nome `filmflix`, **Private**, *sem* README/.gitignore/licença.
2. No primeiro `git push`, abre uma janela de login do GitHub. Autorize no navegador; a credencial fica guardada no Gerenciador de Credenciais do Windows.

## 2. Identidade do Git (uma vez por computador)
```bash
git config --global user.name "Seu Nome"
git config --global user.email "SEU_ID+usuario@users.noreply.github.com"
```
Para não expor seu e-mail pessoal nos commits, use o endereço *noreply* em https://github.com/settings/emails (ative “Keep my email addresses private”).

## 3. Criar o repositório e enviar
```bash
git branch -M main
git add .
git status                       # confira a lista (veja §4)
git commit -m "FilmFlix: versão inicial"

# Opção A (CLI): cria o repositório privado e já envia
gh repo create filmflix --private --source=. --remote=origin --push

# Opção B (site): depois de criar o repositório vazio no navegador
git remote add origin https://github.com/<seu-usuario>/filmflix.git
git push -u origin main
```

## 4. O que NÃO pode ir para o GitHub (já bloqueado no `.gitignore`)
`.env.local` e qualquer `.env.*` (exceto `.env.example`) · `node_modules/` · `.next/` · `.netlify/` · `.vercel/` · chaves (`*.pem`, `*.key`) · relatórios de teste · `.claude/settings.local.json`.

Conferência antes do push:
```bash
git ls-files | grep -E "(^|/)\.env" # deve listar SOMENTE .env.example
git ls-files | grep -E "node_modules|\.next/" # não deve listar nada
```

## 5. Depois do primeiro push
- *Settings → Code security*: ative **Secret scanning**, **Push protection** e **Dependabot alerts**.
- *Settings → Branches*: proteja a `main` (opcional).
- Conecte o repositório à Netlify ([`NETLIFY_DEPLOYMENT.md`](./NETLIFY_DEPLOYMENT.md)) ou à Vercel ([`DEPLOYMENT.md`](./DEPLOYMENT.md)).

## Se um segredo for enviado por engano
1. **Revogue/gere outro** imediatamente no painel do serviço (TMDB, Supabase…). Apagar o arquivo não basta: o valor continua no histórico.
2. Atualize o valor na hospedagem e faça um novo deploy.
3. Depois, se quiser, limpe o histórico (`git filter-repo`) e force o push.
