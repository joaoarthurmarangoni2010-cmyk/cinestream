# Contas e publicação Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Login obrigatório com Supabase, favoritos na conta, chave do TMDB escondida num intermediário (Edge Function) e o site publicado no GitHub Pages.

**Architecture:**
- `js/conta.js` carrega o supabase-js por `import()` dinâmico de URL, só quando é usado. Assim os módulos continuam importáveis no Node para os testes.
- `api.js` chama a função `tmdb` com o token da sessão.
- `favoritos.js` fica só com funções puras (validação, leitura local para a migração, conversão de linhas do banco).
- `favoritos-conta.js` fala com a tabela e mantém um cache em memória, para `ehFavorito` continuar síncrono.
- Cada página começa com `await iniciarPagina()`, que exige o login, monta o cabeçalho com o e-mail e "Sair", e carrega os favoritos.

**Tech Stack:** HTML/CSS/JS puro; Supabase (Auth, Postgres, Edge Functions em Deno/TS); GitHub Pages; `"/c/Program Files/nodejs/node.exe" --test tests/` (Node 26 importa `.ts` removendo os tipos).

**Spec:** `docs/superpowers/specs/2026-11-30-contas-publicacao-design.md`

## Global Constraints

- O supabase-js vem de `https://esm.sh/@supabase/supabase-js@2`, sem npm no site.
- Configuração pública: `js/supabase-config.js`, commitado, com `SUPABASE_URL` e `SUPABASE_CHAVE_PUBLICA`. O antigo `js/config.js` (chave do TMDB) **continua no `.gitignore` e deixa de ser usado**.
- Função: `GET {SUPABASE_URL}/functions/v1/tmdb?caminho=<caminho>&<params>`, com os cabeçalhos `Authorization: Bearer <token>` e `apikey: <chave pública>`.
  - a função acrescenta `api_key` (do secret `TMDB_API_KEY`) e repassa ao TMDB;
  - um 401 do TMDB vira **502**, para não ser confundido com sessão expirada;
  - CORS `*`, porque a proteção é o token e não a origem.
- Caminhos aceitos (regex): `^/(discover|search)/(movie|tv)$`, `^/(movie|tv)/\d+(/watch/providers)?$`, `^/watch/providers/(movie|tv)$`, `^/genre/(movie|tv)/list$`.
- Códigos do `ErroTMDB`:
  - `'sem-sessao' | 'rede' | 'api'`;
  - `sem-sessao` → "Sua sessão expirou. Entre de novo.";
  - `rede` → "Não foi possível conectar ao TMDB. Verifique sua internet.";
  - outros → "Algo deu errado ao falar com o TMDB."
- Tabela `favoritos(user_id, tipo, tmdb_id, title, poster_path, vote_average, vote_count, adicionado_em)`, com chave primária `(user_id, tipo, tmdb_id)`, RLS só do dono e `grant select, insert, delete ... to authenticated`.
- Textos de login:
  - "E-mail ou senha incorretos."
  - "Este e-mail já tem conta."
  - "A senha precisa ter pelo menos 8 caracteres."
  - "Não foi possível conectar. Verifique sua internet."
  - "Seu navegador está bloqueando o armazenamento deste site; não é possível manter você conectado."
  - migração: "Importar N favoritos salvos neste navegador para esta conta?" com [Importar] [Agora não]

## Review Focus

1. **Sessão expirada no meio do uso** → a pessoa vai para `login.html?voltar=<página atual>` e, depois de entrar, volta para a mesma página.
2. **`login.html?voltar=https://outro-site.com`** (ou `//outro-site.com`, ou `javascript:`) → depois de entrar, a pessoa vai para `index.html`.
3. **Chave do TMDB errada no servidor** → aparece a mensagem de erro, e não um loop de redirecionamento para o login.
4. **Uma pessoa nunca lê nem apaga os favoritos de outra** (RLS + `user_id` com padrão `auth.uid()`).
5. **Os favoritos não carregam (rede)** → o resto da página funciona, e os corações ficam desativados com o título "Não foi possível carregar seus favoritos".

---

### Task 1: Intermediário (Edge Function) e esquema do banco

**Files:** Create `supabase/functions/tmdb/caminhos.ts`, `supabase/functions/tmdb/index.ts`, `supabase/esquema.sql`, `tests/caminhos.test.js`

**Interfaces (Produces, `caminhos.ts`, sem nada do Deno):**
- `caminhoPermitido(caminho: string): boolean`
- `montarUrlTmdb(caminho: string, params: URLSearchParams, chave: string): string` → `https://api.themoviedb.org/3${caminho}?<params>&api_key=<chave>`. Se `params` já tiver `api_key`, ela é sobrescrita.

- [ ] **Step 1: Testes que falham:**

```js
test('caminhoPermitido aceita os caminhos do app', () => {
  for (const c of ['/discover/movie', '/discover/tv', '/search/tv', '/movie/603', '/tv/1396', '/movie/603/watch/providers', '/tv/1/watch/providers', '/watch/providers/movie', '/genre/tv/list'])
    assert.equal(caminhoPermitido(c), true, c);
});
test('caminhoPermitido recusa o resto', () => {
  for (const c of ['', '/account', '/movie/abc', '/movie/603/credits', '/discover/person', '/movie/603/../../account', '/genre/movie/list?x=1', 'https://evil.com'])
    assert.equal(caminhoPermitido(c), false, c);
});
test('montarUrlTmdb põe a chave do servidor por último', () => {
  const u = new URL(montarUrlTmdb('/discover/movie', new URLSearchParams('page=2&api_key=falsa'), 'SEGREDO'));
  assert.deepStrictEqual([u.origin + u.pathname, u.searchParams.get('page'), u.searchParams.getAll('api_key')],
    ['https://api.themoviedb.org/3/discover/movie', '2', ['SEGREDO']]);
});
```

- [ ] **Step 2–4:** Rodar → falha; implementar `caminhos.ts`; rodar → `# pass 56`.
- [ ] **Step 5:** `index.ts`, conforme as Global Constraints:
  - `OPTIONS` → 200 com CORS;
  - token ausente ou `getUser` falhou → 401 `{erro}`;
  - caminho não permitido → 400;
  - `fetch` ao TMDB; 401 dele → 502; demais respostas, repassa status e corpo.
  - O cliente usa `npm:@supabase/supabase-js@2` com `SUPABASE_URL` e `SUPABASE_ANON_KEY` do ambiente.
- [ ] **Step 6:** `esquema.sql`:
  - `create table`;
  - `alter table ... enable row level security`;
  - três políticas (`select`/`insert`/`delete`, com `using`/`with check (user_id = auth.uid())`);
  - `grant`.
- [ ] **Step 7:** Commit `"feat: intermediário do TMDB e esquema do banco"`.

### Task 2: Configuração, sessão e API pelo intermediário

**Files:** Create `js/supabase-config.js`, `js/conta.js` · Modify `js/api.js`, `js/ui.js`, `js/lista.js`, `js/detalhes.js`, `js/pagina-favoritos.js`, `tests/api.test.js`, `tests/ui.test.js` · Delete `js/config.example.js`

**Interfaces (Produces):**
- `supabase-config.js`: `SUPABASE_URL`, `SUPABASE_CHAVE_PUBLICA`. Valores de exemplo até o autor criar o projeto: `'COLE_A_URL_DO_PROJETO'` e `'COLE_A_CHAVE_PUBLICA'`.
- `conta.js`:
  - `async obterCliente()` (cache);
  - `async tokenDeAcesso(): string | null`;
  - `async usuarioAtual()`;
  - `async entrar(email, senha)`, `async criarConta(email, senha)`, `async sair()`;
  - `irParaLogin()` → `location.replace('login.html?voltar=' + encodeURIComponent(location.pathname.split('/').pop() + location.search))`.
  - Nada roda no carregamento do módulo.
- `api.js`:
  - `montarUrl(caminho, parametros, base = SUPABASE_URL)` → `${base}/functions/v1/tmdb?caminho=…&language=pt-BR&…` (ignora parâmetros vazios, como hoje);
  - `buscarTMDB` usa o token, e sem token ou com 401 chama `irParaLogin()` e lança `sem-sessao`;
  - `carregarChave` e `CHAVE_MODELO` são removidos.
- `ui.js`:
  - `mensagemDeErro` com os textos novos;
  - `erroDeChave` → `erroDeSessao(erro)`, que é `codigo === 'sem-sessao'`, e quem chamava é atualizado.

- [ ] **Step 1:** Testes (`api.test.js`):
  - os 3 testes de `montarUrl` passam a usar `base = 'https://x.supabase.co'` e esperam `https://x.supabase.co/functions/v1/tmdb`, `caminho=/discover/movie`, `language=pt-BR` e **nenhum** `api_key`;
  - os 2 testes de `carregarChave` são removidos.

  Em `ui.test.js`, os testes de `mensagemDeErro` passam a esperar:
  - `sem-sessao` → "Sua sessão expirou. Entre de novo.";
  - `rede` e o genérico continuam iguais;
  - novo teste: `erroDeSessao` (true para `sem-sessao`, false para `rede`).
- [ ] **Step 2–4:** Rodar → falha; implementar; rodar → `# pass 55` (56 − 2 + 1).
- [ ] **Step 5:** Commit `"feat: API do TMDB passa pelo intermediário com o login"`.

### Task 3: Tela de login e bloqueio das páginas

**Files:** Create `login.html`, `js/login.js`, `js/navegacao.js`, `tests/navegacao.test.js`, `js/pagina.js` · Modify `index.html`, `filme.html`, `serie.html`, `favoritos.html`, `js/lista.js`, `js/detalhes.js`, `js/pagina-favoritos.js`, `css/style.css`

**Interfaces (Produces):**
- `navegacao.js` (puro):
  - `destinoSeguro(voltar: string | null): string` devolve `voltar` só se casar com `^[a-z]+\.html(\?.*)?$` e não começar com `login.html`; caso contrário, devolve `'index.html'`;
  - `armazenamentoFunciona(armazenamento): boolean` tenta `setItem`/`removeItem` numa chave de teste dentro de um `try`;
  - `traduzirErroLogin(erro): string` usa `erro.code`/`erro.message` do Supabase:
    - `invalid_credentials` → "E-mail ou senha incorretos."
    - `user_already_exists` ou mensagem com "already registered" → "Este e-mail já tem conta."
    - `weak_password` → "A senha precisa ter pelo menos 8 caracteres."
    - `TypeError` (rede) → "Não foi possível conectar. Verifique sua internet."
    - outros → "Não foi possível entrar. Tente de novo."
- `pagina.js`: `async iniciarPagina()`. Sem sessão, chama `irParaLogin()` e para (devolve uma Promise que nunca resolve). Com sessão, coloca no cabeçalho `<span class="usuario">email</span>` e `<button class="sair">Sair</button>` e devolve o usuário.

- [ ] **Step 1: Testes que falham** (`navegacao.test.js`):

```js
test('destinoSeguro', () => assert.deepStrictEqual(
  ['index.html?tipo=serie', 'serie.html?id=1', 'favoritos.html', 'https://evil.com', '//evil.com', 'javascript:alert(1)', 'login.html', '', null].map(destinoSeguro),
  ['index.html?tipo=serie', 'serie.html?id=1', 'favoritos.html', 'index.html', 'index.html', 'index.html', 'index.html', 'index.html', 'index.html']));
test('armazenamentoFunciona', () => {
  assert.equal(armazenamentoFunciona({ setItem() {}, removeItem() {} }), true);
  assert.equal(armazenamentoFunciona({ setItem() { throw new Error('bloqueado'); }, removeItem() {} }), false);
  assert.equal(armazenamentoFunciona(null), false);
});
test('traduzirErroLogin', () => assert.deepStrictEqual(
  [{ code: 'invalid_credentials' }, { code: 'user_already_exists' }, { message: 'User already registered' }, { code: 'weak_password' }, new TypeError('Failed to fetch'), {}].map(traduzirErroLogin),
  ['E-mail ou senha incorretos.', 'Este e-mail já tem conta.', 'Este e-mail já tem conta.', 'A senha precisa ter pelo menos 8 caracteres.', 'Não foi possível conectar. Verifique sua internet.', 'Não foi possível entrar. Tente de novo.']));
```

- [ ] **Step 2–4:** → `# pass 58`.
- [ ] **Step 5:** `login.html` + `login.js`:
  - abas Entrar e Criar conta;
  - validação de 8 caracteres antes de enviar;
  - botão desativado enquanto espera;
  - checagem de `armazenamentoFunciona(localStorage)` ao abrir;
  - já logado → `location.replace(destinoSeguro(voltar))`;
  - depois de entrar ou criar conta → migração (Task 4) → `location.replace(destinoSeguro(voltar))`.
- [ ] **Step 6:** Cada página: o script de entrada começa com `await iniciarPagina();`. O cabeçalho ganha um espaço `<div class="conta-cabecalho"></div>`, e o "Sair" chama `sair()` e vai para `login.html`.
- [ ] **Step 7:** `node --check` + testes. Commit `"feat: login obrigatório"`.

### Task 4: Favoritos na conta e migração

**Files:** Create `js/favoritos-conta.js` · Modify `js/favoritos.js`, `tests/favoritos.test.js`, `js/ui.js`, `js/pagina.js`, `js/pagina-favoritos.js`, `js/login.js`

**Interfaces (Produces):**
- `favoritos.js` (puro):
  - `lerFavoritosLocais(armazenamento)` é o antigo `lerFavoritos` renomeado;
  - `paraLinhaDoBanco(item)` → `{ tipo, tmdb_id, title, poster_path, vote_average, vote_count }`;
  - `daLinhaDoBanco(linha)` → `{ tipo, id: linha.tmdb_id, title, poster_path, vote_average, vote_count, adicionadoEm: linha.adicionado_em }`;
  - `marcarComoMigrado(armazenamento, agora)` copia o valor para `${CHAVE}:migrado:${agora}` e remove `CHAVE`;
  - continuam `situacaoStreaming`, `emParalelo`, `CHAVE` e `favoritosDisponiveis`;
  - **saem** o `ehFavorito` e o `alternarFavorito` locais e os testes deles; a lógica de tipo + id vai para `favoritos-conta.js`.
- `favoritos-conta.js`:
  - `async carregarFavoritos(): Item[]` atualiza o cache (`Set` de `tipo:id`) e marca `carregados = true`;
  - `favoritosCarregados(): boolean`;
  - `ehFavorito(tipo, id): boolean` (síncrono, pelo cache);
  - `async alternarFavorito(item): boolean`, com `insert` ou `delete().match({ tipo, tmdb_id })` e atualização do cache;
  - `async importarFavoritos(itens)`, com `upsert(..., { onConflict: 'user_id,tipo,tmdb_id', ignoreDuplicates: true })`.

- [ ] **Step 1:** Testes:
  - renomear as chamadas de `lerFavoritos` para `lerFavoritosLocais`;
  - remover os testes de `ehFavorito`/`alternarFavorito` locais (o de backup inclusive, porque o backup deixa de existir: a migração renomeia em vez de sobrescrever);
  - novos:

```js
test('paraLinhaDoBanco e daLinhaDoBanco', () => {
  const item = { tipo: 'serie', id: 1396, title: 'Breaking Bad', poster_path: '/p.jpg', vote_average: 8.9, vote_count: 10, adicionadoEm: 'x' };
  assert.deepStrictEqual(paraLinhaDoBanco(item), { tipo: 'serie', tmdb_id: 1396, title: 'Breaking Bad', poster_path: '/p.jpg', vote_average: 8.9, vote_count: 10 });
  assert.deepStrictEqual(daLinhaDoBanco({ ...paraLinhaDoBanco(item), user_id: 'u', adicionado_em: '2026-12-01T00:00:00Z' }),
    { tipo: 'serie', id: 1396, title: 'Breaking Bad', poster_path: '/p.jpg', vote_average: 8.9, vote_count: 10, adicionadoEm: '2026-12-01T00:00:00Z' });
});
test('marcarComoMigrado renomeia a chave', () => {
  const a = novo(); a.setItem(CHAVE, '[1]');
  marcarComoMigrado(a, '2026-12-01T00:00:00Z');
  assert.deepStrictEqual([a.getItem(CHAVE), a.getItem(CHAVE + ':migrado:2026-12-01T00:00:00Z')], [null, '[1]']);
});
```

  O armazenamento falso ganha `removeItem(k) { this.dados.delete(k); }`.
- [ ] **Step 2–4:** Rodar → falha; implementar; rodar → todos passam. Anotar o número no ledger.
- [ ] **Step 5:**
  - `ui.js`: o coração usa `favoritos-conta.js`; o clique vira `async` e desativa o botão enquanto salva; se `!favoritosCarregados()`, o botão fica desativado com o título "Não foi possível carregar seus favoritos"; `atualizarCoracoes` vira `async` (`await carregarFavoritos()` e repinta).
  - `pagina.js`: depois do login, `try { await carregarFavoritos() } catch {}`.
  - `pagina-favoritos.js` usa `carregarFavoritos()`, sem os avisos de corrompido e bloqueado.
- [ ] **Step 6:** `login.js`: depois de entrar, se `lerFavoritosLocais(localStorage).favoritos.length > 0`, mostra o painel de migração. [Importar] → `importarFavoritos` + `marcarComoMigrado` + redireciona. [Agora não] → só redireciona.
- [ ] **Step 7:** `node --check` + testes. Commit `"feat: favoritos guardados na conta"`.

### Task 5: Instruções de publicação

**Files:** Modify `README.md`, `.gitignore`

- [ ] **Step 1:** README: o que é o projeto e o endereço publicado (preenchido no fim); passo a passo do Supabase, com os nomes dos menus do painel em inglês:
  - criar o projeto;
  - SQL Editor → colar `supabase/esquema.sql` → Run;
  - Authentication → Sign In / Providers → Email → desligar "Confirm email";
  - Edge Functions → criar `tmdb` com os dois arquivos, desligar "Verify JWT" e fazer o deploy;
  - Edge Functions → Secrets → `TMDB_API_KEY`;
  - Project Settings → API Keys → copiar a URL e a chave pública para `js/supabase-config.js`;
  - onde desligar novos cadastros.

  Também o passo a passo do GitHub Pages, e como rodar localmente e os testes.
- [ ] **Step 2:** Commit `"docs: README com Supabase e GitHub Pages"`.
- [ ] **Step 3: Checkpoint (autor):** seguir o README para configurar o Supabase e passar a URL e a chave pública. O executor preenche `supabase-config.js`, testa a função ao vivo pelo Node (sem token → 401; com uma conta de teste → 200) e pede ao autor que teste o login no Live Server.
- [ ] **Step 4: Publicação:**
  - o autor cria o repositório público `cinestream` no GitHub;
  - o executor faz `git remote add origin …` e `git push -u origin main`, com o autor autenticando no navegador;
  - o autor ativa o Pages (Settings → Pages → Deploy from a branch → main / root);
  - o executor confere o endereço publicado e atualiza o README.
