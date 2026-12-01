# CineStream

Catálogo de **filmes e séries disponíveis agora em streaming por assinatura no Brasil**, com dados do TMDB.
Cada pessoa entra com a própria conta e guarda seus favoritos.

Feito com HTML, CSS e JavaScript puro (sem frameworks, sem etapa de build). Contas, favoritos e o
acesso ao TMDB passam pelo [Supabase](https://supabase.com). O site fica no GitHub Pages.

**Site publicado:** https://joaoarthurmarangoni2010-cmyk.github.io/cinestream/

## Como as peças se encaixam

- **Páginas:** `index.html` (tela inicial "Em alta", top 5 de filmes), `catalogo.html` (filmes e séries com filtros),
  `filme.html` / `serie.html` (detalhes, trailer, elenco e equipe), `favoritos.html` e `login.html`.

- **Site** (`*.html`, `css/`, `js/`): roda no navegador. Não conhece a chave do TMDB.
- **Supabase Auth**: contas com e-mail e senha.
- **Tabela `favoritos`** (`supabase/esquema.sql`): os favoritos de cada pessoa. As regras do banco (RLS)
  só deixam cada um ver e mexer nos próprios.
- **Função `tmdb`** (`supabase/functions/tmdb/index.ts`): o intermediário. Confere o login, guarda a chave do TMDB
  e só repassa os pedidos que o app usa.

## Configurar o Supabase (uma vez)

1. Em https://supabase.com, clique em **New project**. Dê um nome (ex.: `cinestream`), crie uma senha
   para o banco (guarde-a) e escolha a região **South America (São Paulo)**. Espere o projeto ficar pronto.
2. **Banco:** no menu da esquerda, **SQL Editor** → **New query**. Cole todo o conteúdo de
   `supabase/esquema.sql` e clique em **Run**. Deve aparecer "Success". (Pode rodar de novo sem problema.)
3. **Login sem confirmação por e-mail:** **Authentication** → **Sign In / Providers** → **Email** →
   desligue **Confirm email** → **Save**.
4. **Chave do TMDB (secret):** **Edge Functions** → **Secrets** → **Add new secret**.
   Nome: `TMDB_API_KEY`. Valor: a sua *Chave da API* do TMDB (themoviedb.org → Configurações → API).
5. **Intermediário:** **Edge Functions** → **Deploy a new function** → **Via Editor**.
   - Nome da função: `tmdb`.
   - O editor abre com um arquivo `index.ts` de exemplo. **Não renomeie.** Apague o código de
     exemplo e cole todo o conteúdo de `supabase/functions/tmdb/index.ts` (é um arquivo só).
   - Clique em **Deploy function**.
   - Depois, nos detalhes da função (**Details** / **Settings**), **desligue "Verify JWT"** (ou
     "Enforce JWT verification") e salve. A própria função confere o login.
6. **Chaves para o site:** copie dois valores:
   - a **Project URL** (ex.: `https://abcdefgh.supabase.co`): botão **Connect** no topo do painel,
     ou **Project Settings** → **Data API**;
   - a chave pública: **Project Settings** → **API Keys** → **Publishable key** (`sb_publishable_...`)
     ou, em projetos antigos, **anon public**.

   Cole as duas em `js/supabase-config.js` e **faça commit desse arquivo** (o site publicado precisa dele).
   **Nunca** use a chave `secret` / `service_role` no site.
7. **"Esqueci minha senha":** **Authentication** → **URL Configuration**.
   - **Site URL:** `https://SEU-USUARIO.github.io/cinestream/` → **Save**.
   - **Redirect URLs** → **Add URL**, uma de cada vez:
     `https://SEU-USUARIO.github.io/cinestream/nova-senha.html` e `http://127.0.0.1:5500/nova-senha.html`.
     (Se o link do e-mail cair em outra página do site, o site leva para `nova-senha.html` sozinho.)
   - Opcional: **Authentication** → **Emails** → **Reset Password** para traduzir o texto do e-mail.
   - Limite: o e-mail embutido do Supabase só entrega para e-mails da **equipe do projeto** e poucos por hora.
     Para todas as pessoas receberem, configure um serviço de e-mail em **Authentication** → **Emails** → **SMTP Settings**.

### Se algo não funcionar

- **Só aparece "Não foi possível conectar ao TMDB. Verifique sua internet"**, mesmo com internet:
  quase sempre a função recusou o pedido antes de rodar. Confira se **Verify JWT** está desligado na
  função `tmdb` e veja **Edge Functions** → `tmdb` → **Logs**.
- **"Algo deu errado ao falar com o TMDB"** em tudo: confira o secret `TMDB_API_KEY` (nome e valor).
- **Página parada com "O site ainda não foi configurado"**: `js/supabase-config.js` ainda tem `COLE_...`.
- **O site parou depois de dias sem uso**: no plano gratuito o Supabase **pausa** projetos parados por
  cerca de uma semana. Entre no painel e clique em **Restore project**.

### Fechar o cadastro, se precisar

Qualquer pessoa pode criar conta. Se aparecer abuso (contas falsas gastando a cota do TMDB):
**Authentication** → **Sign In / Providers** → desligue **Allow new users to sign up**.
Quem já tem conta continua entrando.

## Publicar no GitHub Pages

1. Em https://github.com, clique em **New repository**. Nome: `cinestream`. Visibilidade **Public**
   (o Pages gratuito exige). **Não** marque "Add a README".
2. No terminal, dentro da pasta do projeto, confira que está na branch `main` com tudo commitado
   (inclusive `js/supabase-config.js` preenchido) e envie:
   ```
   git status
   git remote add origin https://github.com/SEU-USUARIO/cinestream.git
  
   ```
   O Git abre o navegador para você autorizar.
3. No repositório: **Settings** → **Pages** → **Source: Deploy from a branch** → Branch **main**,
   pasta **/ (root)** → **Save**. Em um ou dois minutos o site fica em
   `https://SEU-USUARIO.github.io/cinestream/`.

## Rodar no seu computador

Com o Supabase configurado, abra `index.html` no VS Code e escolha **Open with Live Server**
(`http://127.0.0.1:5500`). Você vai cair na tela de login.

## Antes de publicar uma mudança

Se `supabase/functions/tmdb/index.ts` mudou, cole o arquivo de novo no Supabase (**Edge Functions** → `tmdb` →
**Code**), clique em **Deploy** e confira se **Verify JWT** continua desligado.

Rode `npm run versao` e faça commit de tudo. O comando atualiza a marca `?v=...` nos endereços dos
arquivos, para o navegador de quem já visitou o site baixar a versão nova inteira (sem misturar com a antiga).

## Testes

As regras que não dependem da página nem do Supabase têm testes automáticos:

```
npm test
```

(usa só o Node, nada para instalar).

## Créditos

Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB.
Dados de streaming fornecidos por JustWatch.
