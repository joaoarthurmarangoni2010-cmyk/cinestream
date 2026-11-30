# Contas com login e publicação — Design

Data: 2026-11-30 · Etapa 4 de 4 (antes: ajustes, favoritos, séries)

## Intenção e o porquê

O autor quer **publicar o CineStream** para outras pessoas usarem, cada uma com **sua própria conta**. Com a conta, a pessoa faz o mesmo que o autor faz hoje: ver filmes e séries, filtrar, buscar e favoritar. **Todo o site exige login** (decisão do autor). Ainda é um projeto de estudo: o app continua em HTML/CSS/JS puro, e a parte nova deve ser pequena e compreensível.

## Objetivos

- Criar conta e entrar com e-mail e senha. Sair.
- Nenhuma página do app funciona sem login. Quem não está logado é levado para a tela de entrar e, depois de entrar, volta para onde estava.
- Favoritos guardados **na conta** (em qualquer computador ou celular), separados por pessoa.
- Os favoritos que o autor já tem no navegador vão para a conta dele no primeiro login.
- A chave do TMDB **sai do navegador**: só um intermediário no servidor a conhece, e ele só atende quem está logado.
- Site publicado num endereço público (GitHub Pages).

## Não-objetivos (primeira versão)

- **"Esqueci minha senha"**, troca de e-mail e exclusão de conta. *(decisão de Claude, para manter a etapa menor; candidato à próxima etapa)*
- Login com Google ou outras redes.
- Perfis, fotos, listas compartilhadas entre pessoas.
- Domínio próprio.

## Anti-objetivos

- Bloqueio só "de fachada": esconder a tela, mas deixar a API do TMDB acessível sem login.
- Uma pessoa ver ou alterar os favoritos de outra.
- A chave do TMDB aparecer no código publicado ou no histórico do Git.
- Perder os favoritos que já estão no navegador do autor.
- O app ficar ilegível para quem está aprendendo (frameworks, build, npm no site).

## Restrições

- **Supabase** (plano gratuito): contas (Auth), banco Postgres e Edge Functions. *(escolhido pelo autor)*
- **GitHub Pages** para o site. *(escolhido pelo autor)* Ele publica o que está no repositório, então nada secreto pode ficar no repositório.
- O cliente do Supabase é carregado por import de URL (`https://esm.sh/@supabase/supabase-js@2`). Nada de npm no site.
- A **URL do projeto** e a **chave pública (anon)** do Supabase podem ficar no código publicado. Elas foram feitas para isso; a proteção vem das regras de acesso do banco (RLS). A **chave do TMDB** fica só nos *secrets* do Supabase.
- O ambiente local tem Node 26 (`"/c/Program Files/nodejs/node.exe"`), que roda testes de arquivos `.ts` sem instalar nada (remove os tipos automaticamente). Não há Deno nem o CLI do Supabase instalados. O `gh` (CLI do GitHub) também não.
- O autor vai precisar criar contas no Supabase e no GitHub e colar algumas chaves. As instruções têm que ser passo a passo, no nível dele.

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. Supabase + GitHub Pages** (**escolhida pelo autor**) | Login seguro pronto; banco com regras por usuário; intermediário para a chave; grátis sem cartão; site continua puro | Contas em dois serviços; intermediário em TypeScript |
| B. Firebase | Tudo num lugar só | Funções exigem cartão (plano pago); banco não é SQL |
| C. Servidor próprio (Node + banco) no Render/Railway | Mais aprendizado de servidor | Muito mais trabalho; login feito à mão é arriscado; deploy complexo |

## Design

### Visão geral

```
navegador (GitHub Pages)            Supabase
┌──────────────────────┐   login   ┌──────────────┐
│ login.html           │──────────▶│ Auth         │
│ index / filme / série│           ├──────────────┤
│ favoritos            │──────────▶│ tabela       │  (RLS: cada um só vê o seu)
│                      │ favoritos │ favoritos    │
│                      │           ├──────────────┤
│ api.js ──────────────┼──────────▶│ função tmdb  │──▶ api.themoviedb.org
└──────────────────────┘  com o    └──────────────┘   (chave só aqui)
                          token do login
```

### Configuração (`js/config.js`)

- Passa a guardar `SUPABASE_URL` e `SUPABASE_ANON_KEY`, ambas públicas. **Agora é commitado** (sai do `.gitignore`), porque o site publicado precisa dele.
- A `API_KEY` do TMDB **sai** do arquivo. Antes do primeiro commit do novo `config.js`, confirmar que a chave antiga não está nele.
- `config.example.js` explica os dois campos novos.

### Conta e sessão (`js/conta.js`)

- Cria um único cliente Supabase (`createClient(SUPABASE_URL, SUPABASE_ANON_KEY)`) e exporta funções:
  - `entrar(email, senha)`
  - `criarConta(email, senha)`
  - `sair()`
  - `usuarioAtual()`
  - `exigirLogin()`: em todas as páginas exceto `login.html`. Sem sessão, faz `location.replace('login.html?voltar=' + encodeURIComponent(caminho atual + query))`. Com sessão, devolve o usuário.
  - `tokenDeAcesso()`, usado por `api.js`.
- **Confirmação de e-mail desligada** no Supabase: quem cria conta já entra. *(decisão de Claude: o envio de e-mails do plano gratuito tem um limite baixo por hora, e confirmar e-mail não ajuda num projeto de estudo. Ponto para religar se o site crescer.)*
- Senha com no mínimo 8 caracteres.
- **Cadastro aberto a qualquer pessoa** *(decisão do autor)*, sem captcha e sem convite. O risco aceito é alguém criar contas falsas e gastar a cota da chave do TMDB. Se acontecer, o autor desliga "Allow new users to sign up" no painel do Supabase. O README explica onde fica essa opção.

### Tela `login.html` + `js/login.js`

```
┌──────────────────────────────┐
│         CineStream           │
│  [ Entrar ] [ Criar conta ]  │
│  E-mail  [______________]    │
│  Senha   [______________]    │
│        [   Entrar   ]        │
│  (mensagem de erro aqui)     │
└──────────────────────────────┘
```

- Duas abas no mesmo formulário: Entrar e Criar conta.
- Erros em português:
  - "E-mail ou senha incorretos."
  - "Este e-mail já tem conta."
  - "A senha precisa ter pelo menos 8 caracteres."
  - "Não foi possível conectar. Verifique sua internet."
- O botão fica desativado enquanto espera a resposta.
- Depois de entrar, volta para `voltar` se for um caminho **do próprio site**. Caso contrário, vai para `index.html`, para não servir de trampolim para outro site.
- Quem já está logado e abre `login.html` vai direto para `index.html`.

### Cabeçalho

Todas as páginas logadas mostram o e-mail da pessoa e um botão "Sair". Sair encerra a sessão e leva para `login.html`.

### Intermediário do TMDB (Edge Function `tmdb`)

- Arquivos `supabase/functions/tmdb/index.ts` e `supabase/functions/tmdb/caminhos.ts`, no repositório e sem segredos.
- **Exige login de verdade, conferido dentro da função.** A chave pública do Supabase é ela mesma um token aceito pela verificação automática, e projetos novos usam chaves "publishable" e outro esquema de assinatura. Por isso:
  - a opção "Verify JWT" do painel fica **desligada**;
  - a função valida o token recebido com `supabase.auth.getUser(token)` (cliente criado dentro da função com as variáveis de ambiente que o Supabase já fornece);
  - sem usuário válido, responde 401.
  *(correção apontada na revisão do design)*
- Recebe `GET .../functions/v1/tmdb?caminho=/discover/movie&<parâmetros>` e repassa ao TMDB com a chave do *secret* `TMDB_API_KEY`. Devolve o status e o JSON do TMDB.
- **Só aceita caminhos de uma lista**:
  - prefixos: `/discover/movie`, `/discover/tv`, `/search/movie`, `/search/tv`, `/movie/<id>`, `/tv/<id>` (com ou sem `/watch/providers`), `/watch/providers/movie`, `/watch/providers/tv`, `/genre/movie/list`, `/genre/tv/list`;
  - qualquer outro caminho → 400.
  - Isso impede que alguém use o intermediário para outras partes da API com a chave do app.
- A validação do caminho é uma **função pura exportada**, num arquivo próprio (`caminhos.ts`) sem nada específico do Deno, sem imports remotos e sem enums. O `index.ts` a importa com a extensão explícita (`./caminhos.ts`), e o Node consegue importar e testar o arquivo. O editor de funções do painel aceita vários arquivos, então as instruções mandam criar os dois.
- CORS: libera o endereço do GitHub Pages e `http://127.0.0.1:5500` (Live Server). Responde às requisições `OPTIONS`.
- **`js/api.js` muda pouco**: `buscarTMDB` chama o intermediário com o token da sessão, em vez de chamar o TMDB com a chave.
  - Os códigos de erro continuam: `rede`, `api`, e `sem-chave` passa a se chamar `sem-sessao`.
  - Um 401 do intermediário (sessão expirada) leva para `login.html?voltar=...`.
  - `montarUrl` e os testes de URL são adaptados ao novo endereço.

### Favoritos na conta

- **Tabela `favoritos`**:
  - colunas: `user_id uuid` (referência a `auth.users`, padrão `auth.uid()`), `tipo text` (`'filme'` ou `'serie'`), `tmdb_id int`, `title text`, `poster_path text`, `vote_average real`, `vote_count int`, `adicionado_em timestamptz` (padrão `now()`);
  - chave primária `(user_id, tipo, tmdb_id)`.
- **RLS ligado**, com políticas para `select`, `insert` e `delete` só onde `user_id = auth.uid()`. Também `grant select, insert, delete on favoritos to authenticated`, porque projetos novos podem não expor tabelas novas automaticamente. Não há política de `update`. O SQL fica versionado em `supabase/esquema.sql`.
- **`js/favoritos.js`** passa a ser assíncrono e a falar com o Supabase:
  - `carregarFavoritos()` → lista do mais novo para o mais velho;
  - `alternarFavorito(item)` → `true`/`false`.
  - A página guarda os favoritos num conjunto em memória (`tipo:id`) para pintar os corações sem consultar o banco por cartão.
  - As funções puras que existem hoje (`situacaoStreaming`, `emParalelo` e a validação de item) continuam e são testadas.
- **Migração do navegador** *(decisão de Claude)*:
  - Ao entrar num navegador que tenha favoritos em `cinestream:favoritos:v1`, aparece a pergunta: "Importar N favoritos salvos neste navegador para esta conta?" com os botões [Importar] e [Agora não].
  - **Importar**: os itens válidos são enviados com insert que ignora repetidos (`upsert` com `ignoreDuplicates: true`, que não precisa de política de update). Depois a chave local é **renomeada** para `cinestream:favoritos:v1:migrado:<data>`.
  - **Agora não**: nada muda, e a pergunta volta no próximo login.
  - Assim, uma conta de teste criada no computador do autor não "rouba" os favoritos dele.
- O armazenamento bloqueado no navegador deixa de importar para favoritos, mas o login do Supabase também usa `localStorage`. Nesse caso a biblioteca **não dá erro**: ela guarda a sessão só na memória, e o login "some" na página seguinte. Por isso `login.js` **testa o `localStorage` por conta própria** (gravar e apagar uma chave de teste dentro de um try). Se falhar, a tela de login mostra: "Seu navegador está bloqueando o armazenamento deste site; não é possível manter você conectado."
- Um erro ao salvar um favorito (rede) deixa o coração como estava e mostra o título "Não foi possível salvar o favorito", como hoje.

### Publicação

- **GitHub**: o autor cria a conta e um repositório (público, porque o GitHub Pages gratuito exige isso). Claude configura o `git remote` e envia (`git push`) com o autor autenticando no navegador.
  - Antes do primeiro push, conferir que nenhum commit do histórico contém a chave do TMDB. A chave nunca foi commitada até hoje: `js/config.js` estava no `.gitignore`, e isso foi verificado na etapa 1.
- **GitHub Pages**: publicar a partir da branch `main`, pasta raiz. O endereço fica `https://<usuario>.github.io/<repositorio>/`.
  - Todos os caminhos do site já são relativos (`css/style.css`, `index.html`), então funcionam dentro da subpasta.
- **Supabase**: o autor cria o projeto. Claude escreve o passo a passo para:
  - rodar `supabase/esquema.sql` no SQL Editor;
  - desligar a confirmação de e-mail;
  - cadastrar o *secret* `TMDB_API_KEY`;
  - criar a função `tmdb`, colando o código no editor de funções do painel, sem instalar nada;
  - copiar a URL do projeto e a chave pública. Em projetos novos ela se chama "publishable key" (`sb_publishable_…`); em antigos, "anon key". `config.js` aceita qualquer uma das duas.

  "Site URL / Redirect URLs" só importam com e-mails de confirmação ou de senha, que estão desligados. O passo fica como opcional.
- `README.md` atualizado com tudo isso e com o endereço publicado.
- A pasta `docs/` (design e planos) é publicada junto. Não é sensível, mas fica acessível pelo endereço do site, o que é aceitável.

### Testes

- **Continuam no Node** (`node --test tests/`):
  - as funções puras de hoje;
  - a validação de caminho do intermediário (importando o `.ts`);
  - a validação do `voltar` do login;
  - a montagem da URL do intermediário.
- O que depende do Supabase de verdade (login, banco, função) é verificado manualmente pelo autor no site publicado, com uma lista de conferência.

## Deixado para quem for construir

- Divisão exata dos arquivos novos e nomes das funções internas.
- Visual da tela de login, dentro da paleta roxo→azul.
- Ordem das tarefas, mas cada uma deve deixar o app funcionando:
  1. intermediário + `api.js` (com login simples de teste);
  2. login e bloqueio das páginas;
  3. favoritos na conta + migração;
  4. publicação.
