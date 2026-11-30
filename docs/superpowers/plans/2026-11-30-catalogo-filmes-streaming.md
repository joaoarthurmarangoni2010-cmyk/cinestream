# CineStream (Catálogo de Filmes em Streaming) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um site em HTML/CSS/JS puro que lista filmes disponíveis em streaming por assinatura no Brasil (via API do TMDB), com filtros, busca e página de detalhes.

**Architecture:** Duas páginas HTML (`index.html` lista, `filme.html?id=` detalhes). Funções puras (montar URL, ler/escrever estado da URL, formatação) ficam em módulos separados, sem dependência do DOM, e são testadas com o test runner embutido do Node; o código que mexe no DOM fica em `lista.js` e `filme.js` e é verificado manualmente no navegador.

**Tech Stack:** HTML, CSS, JavaScript (ES modules), sem dependências npm, sem build. Testes: `node:test` + `node:assert/strict` (Node v26, já instalado em `C:\Program Files\nodejs\`). Servidor local: extensão Live Server do VS Code (`http://127.0.0.1:5500`). Git.

**Spec:** `docs/superpowers/specs/2026-11-30-catalogo-filmes-streaming-design.md`

## Global Constraints

- Sem frameworks, sem bibliotecas, sem npm, sem etapa de build.
- Toda chamada ao TMDB usa `language=pt-BR`; chamadas de streaming usam `watch_region=BR`.
- Listagem usa `with_watch_monetization_types=flatrate`.
- Autenticação: parâmetro `api_key` (v3). Base: `https://api.themoviedb.org/3`. Imagens: `https://image.tmdb.org/t/p/{tamanho}{caminho}`.
- `js/config.js` nunca é commitado (`.gitignore`); `js/config.example.js` é o modelo.
- Rodapé em ambas as páginas: logo do TMDB + "Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB." + "Dados de streaming fornecidos por JustWatch."
- Nome do app: "CineStream". Tema escuro, destaques em gradiente do roxo ao azul.
- Código, nomes de funções e textos de interface em português, comentários curtos explicando o "porquê" — o autor está aprendendo.
- Testes: `node --test tests/` (rodar pelo PowerShell; o Node não está no PATH do Git Bash — lá usar `"/c/Program Files/nodejs/node.exe" --test tests/`). Nenhum pacote npm; `package.json` existe só com `{"type": "module", "scripts": {"test": "node --test tests/"}}`. Módulos testados (`api.js`, `estado.js`, `formatar.js`) não podem tocar em `document`/`window` no nível do módulo.
- Não há navegador controlável: tarefas com interface terminam com um **checkpoint** em que o executor pede ao autor para abrir a página no Live Server e confirmar.

## Review Focus

1. **`js/config.js` ausente ou chave vazia/errada** → a página mostra a mensagem "configure js/config.js", não fica em branco. Teste: `carregarChave` com módulo ausente (Task 1) + checkpoint manual com chave errada (Task 5).
2. **Filme sem pôster / sem backdrop / sem nota** → placeholder e "–", nunca `null`/`undefined` na tela nem imagem quebrada. Testes de `urlImagem` e `formatarNota` (Task 2).
3. **URL editada à mão ou antiga** (`?servicos=abc|8&ordem=xyz&genero=`) → valores inválidos são ignorados, caindo nos padrões. Teste em `lerEstado` (Task 3).
4. **Texto de busca com acentos, espaços e `&`** (`"amor & ódio"`) → vai e volta da URL intacto e chega à API codificado. Testes em `estadoParaQuery`/`lerEstado` e `montarUrl` (Tasks 1 e 3).
5. **Filme sem dados de streaming para BR** → "Não disponível em streaming no Brasil no momento." Teste de `agruparProvedores(undefined)` (Task 6).

---

## File Structure

```
index.html              lista (Tasks 1–5, 7)
filme.html              detalhes (Task 6)
css/style.css           estilos das duas páginas
img/tmdb-logo.svg       logo oficial do TMDB (página de branding do TMDB)
js/config.example.js    export const API_KEY = 'COLE_SUA_CHAVE_AQUI';
js/config.js            cópia com a chave real (ignorado pelo git)
js/api.js               URL + fetch + funções por endpoint
js/estado.js            estado da lista <-> query string <-> parâmetros do discover
js/formatar.js          funções puras de exibição
js/ui.js                pedaços de DOM compartilhados (cartão, mensagens)
js/lista.js             lógica da página de lista
js/filme.js             lógica da página de detalhes
tests/*.test.js         um arquivo de teste por módulo (node:test)
package.json            só "type": "module" e o script de teste
.gitignore
README.md               como pegar a chave e rodar com Live Server
```

---

### Task 1: Esqueleto, API e os primeiros 20 filmes na tela

**Files:**
- Create: `.gitignore`, `README.md`, `package.json`, `index.html`, `js/config.example.js`, `js/api.js`, `js/lista.js`, `tests/api.test.js`

**Interfaces:**
- Produces:
  - Convenção de teste (todas as tasks): `import { test } from 'node:test'; import assert from 'node:assert/strict';` — nos trechos abaixo, `teste` = `test` e `igual(a, b)` = `assert.deepStrictEqual(a, b)`.
  - `js/api.js`:
    - `class ErroTMDB extends Error` com `codigo: 'sem-chave' | 'chave-invalida' | 'rede' | 'api'`.
    - `montarUrl(caminho: string, parametros: object, apiKey: string): string` — junta base + caminho, adiciona `api_key` e `language=pt-BR`, ignora parâmetros `undefined`, `null` ou `''`, usa `URLSearchParams`.
    - `async carregarChave(importar = () => import('./config.js')): string` — `import()` dinâmico em `try/catch`; falha ou `API_KEY` vazia ou igual a `'COLE_SUA_CHAVE_AQUI'` → `ErroTMDB('sem-chave')`. Guarda a chave em cache no módulo.
    - `async buscarTMDB(caminho: string, parametros = {}): object` — `fetch` falhou → `'rede'`; status 401 → `'chave-invalida'`; outro `!ok` → `'api'`.
    - `async listarFilmes(parametros: object, pagina = 1): {results, page, total_pages}` — chama `/discover/movie` com `parametros` + `page`.

- [ ] **Step 1:** `git init`; criar `.gitignore` com `js/config.js` e `node_modules/`; `package.json` conforme Global Constraints; `README.md` com: criar conta no TMDB → Configurações → API → copiar "Chave da API"; copiar `js/config.example.js` para `js/config.js` e colar a chave; abrir `index.html` com "Open with Live Server"; rodar testes com `npm test`.
- [ ] **Step 2: Escrever os testes que falham** em `tests/api.test.js`:

```js
teste('montarUrl junta base, chave e idioma', () => {
  const url = new URL(montarUrl('/discover/movie', { page: 2 }, 'K'));
  igual(url.origin + url.pathname, 'https://api.themoviedb.org/3/discover/movie');
  igual(url.searchParams.get('api_key'), 'K');
  igual(url.searchParams.get('language'), 'pt-BR');
  igual(url.searchParams.get('page'), '2');
});
teste('montarUrl ignora parâmetros vazios', () => {
  const url = new URL(montarUrl('/x', { a: undefined, b: null, c: '' , d: 0 }, 'K'));
  igual([url.searchParams.has('a'), url.searchParams.has('b'), url.searchParams.has('c'), url.searchParams.get('d')], [false, false, false, '0']);
});
teste('montarUrl codifica acentos, espaços e &', () => {
  const url = new URL(montarUrl('/search/movie', { query: 'amor & ódio' }, 'K'));
  igual(url.searchParams.get('query'), 'amor & ódio');
});
teste('carregarChave sem config.js lança sem-chave', async () => {
  try { await carregarChave(() => Promise.reject(new Error('404'))); igual('não lançou', 'lançou'); }
  catch (e) { igual(e.codigo, 'sem-chave'); }
});
teste('carregarChave com chave modelo lança sem-chave', async () => {
  try { await carregarChave(() => Promise.resolve({ API_KEY: 'COLE_SUA_CHAVE_AQUI' })); igual('não lançou', 'lançou'); }
  catch (e) { igual(e.codigo, 'sem-chave'); }
});
```

(O cache da chave não pode fazer o segundo teste passar sem verificar: o cache só guarda chaves válidas.)

- [ ] **Step 3:** `npm test`. Esperado: falha (`Cannot find module .../js/api.js`).
- [ ] **Step 4:** Implementar `js/config.example.js` e `js/api.js` conforme Interfaces.
- [ ] **Step 5:** `npm test`. Esperado: `# pass 5`, `# fail 0`.
- [ ] **Step 6:** `index.html` mínimo (título "CineStream", `<main id="grade">`) + `js/lista.js` que chama `listarFilmes({ watch_region: 'BR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc' })` e mostra título de cada um numa lista simples. Erros por enquanto: `console.error`.
- [ ] **Step 7: Checkpoint** — autor cria `js/config.js` com a chave real. Executor confere a chave pelo Node: `node -e "import('./js/api.js').then(m => m.listarFilmes({watch_region:'BR',with_watch_monetization_types:'flatrate'})).then(r => console.log(r.results.length))"` → `20`. Autor abre `http://127.0.0.1:5500/index.html` e vê 20 títulos.
- [ ] **Step 8:** `git add .` (conferir com `git status` que `js/config.js` NÃO aparece) e `git commit -m "feat: esqueleto, cliente da API e primeira lista de filmes"`.

---

### Task 2: Cartões, layout, paleta e rodapé

**Files:**
- Create: `js/formatar.js`, `js/ui.js`, `css/style.css`, `img/tmdb-logo.svg`, `tests/formatar.test.js`
- Modify: `index.html`, `js/lista.js`

**Interfaces:**
- Produces:
  - `js/formatar.js`:
    - `urlImagem(caminho: string | null, tamanho: string): string | null` — `null` se não houver caminho.
    - `formatarNota(nota: number | null | undefined, votos = 1): string` — 1 casa decimal com ponto (`'7.8'`); `'–'` se nota ausente ou `votos === 0`.
  - `js/ui.js`:
    - `criarCartao(filme: {id, title, poster_path, vote_average, vote_count}): HTMLElement` — `<a href="filme.html?id={id}">` com pôster `w342` (ou `<div class="sem-poster">Sem imagem</div>`), título e `★ {nota}`. Usa `textContent`, nunca `innerHTML` com dados da API.
    - `mostrarMensagem(alvo: HTMLElement, texto: string, botao?: {texto: string, aoClicar: () => void}): void`
    - `criarRodape(): HTMLElement` — conteúdo do rodapé das Global Constraints.

- [ ] **Step 1: Testes que falham** em `tests/formatar.test.js`:

```js
teste('urlImagem monta URL', () => igual(urlImagem('/a.jpg', 'w342'), 'https://image.tmdb.org/t/p/w342/a.jpg'));
teste('urlImagem sem caminho', () => { igual(urlImagem(null, 'w342'), null); igual(urlImagem('', 'w342'), null); });
teste('formatarNota uma casa', () => { igual(formatarNota(7.834), '7.8'); igual(formatarNota(8), '8.0'); });
teste('formatarNota ausente', () => { igual(formatarNota(undefined), '–'); igual(formatarNota(0, 0), '–'); });
```

- [ ] **Step 2:** `npm test`. Esperado: falha (módulo `formatar.js` não existe).
- [ ] **Step 3:** Implementar `js/formatar.js` e `js/ui.js` (`ui.js` não é testado no Node — usa DOM).
- [ ] **Step 4:** `npm test`. Esperado: `# pass 9`, `# fail 0`.
- [ ] **Step 5:** `css/style.css`: variáveis CSS para a paleta (fundo ~`#0d0b1a`, roxo ~`#7b2ff7`, azul ~`#2f80ed`, gradiente `linear-gradient(90deg, roxo, azul)` no cabeçalho, nas notas e no hover/foco dos cartões); cabeçalho com nome + espaço do campo de busca; layout com coluna de filtros (vazia por ora) + `#grade` em `grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))`; abaixo de 700px a coluna de filtros vai para cima. `lista.js` passa a usar `criarCartao`; `index.html` recebe o rodapé.
- [ ] **Step 6: Checkpoint** — autor confere grade de pôsteres com tema roxo→azul, cartão clicável (página de destino ainda não existe), rodapé visível, layout em janela estreita.
- [ ] **Step 7:** `git commit -am`/`git add` dos novos arquivos: `"feat: cartões de filme, layout e tema"`.

---

### Task 3: Estado da lista na URL (filtros e busca)

**Files:**
- Create: `js/estado.js`, `tests/estado.test.js`
- Modify: (nenhum)

**Interfaces:**
- Produces (`js/estado.js`):
  - Tipo `Estado = { servicos: number[], genero: number | null, ordem: 'popularidade' | 'avaliacao' | 'recentes', busca: string }`.
  - `ESTADO_PADRAO: Estado = { servicos: [], genero: null, ordem: 'popularidade', busca: '' }`.
  - `lerEstado(query: string): Estado` — lê `servicos` (ids separados por `|`), `genero`, `ordem`, `busca`; ignora valores inválidos.
  - `estadoParaQuery(estado: Estado): string` — começa com `?` ou é `''`; omite campos iguais ao padrão. Ordem das chaves: `servicos`, `genero`, `ordem`, `busca`.
  - `parametrosDiscover(estado: Estado, hoje: string /* 'AAAA-MM-DD' */): object` — sempre `watch_region: 'BR'`, `with_watch_monetization_types: 'flatrate'`; `with_watch_providers` = servicos com `|` (omitido se vazio); `with_genres`; ordem:
    - `popularidade` → `sort_by: 'popularity.desc'`
    - `avaliacao` → `sort_by: 'vote_average.desc'`, `'vote_count.gte': 100`
    - `recentes` → `sort_by: 'primary_release_date.desc'`, `'primary_release_date.lte': hoje`, `'vote_count.gte': 10`

- [ ] **Step 1: Testes que falham** em `tests/estado.test.js`:

```js
teste('lerEstado vazio = padrão', () => igual(lerEstado(''), ESTADO_PADRAO));
teste('lerEstado completo', () => igual(
  lerEstado('?servicos=8%7C119&genero=28&ordem=recentes'),
  { servicos: [8, 119], genero: 28, ordem: 'recentes', busca: '' }));
teste('lerEstado ignora lixo', () => igual(
  lerEstado('?servicos=abc|8&ordem=xyz&genero='),
  { servicos: [8], genero: null, ordem: 'popularidade', busca: '' }));
teste('ida e volta preserva busca com acento e &', () => {
  const e = { ...ESTADO_PADRAO, servicos: [8], busca: 'amor & ódio' };
  igual(lerEstado(estadoParaQuery(e)), e);
});
teste('estadoParaQuery omite padrão', () => igual(estadoParaQuery(ESTADO_PADRAO), ''));
teste('parametrosDiscover padrão', () => igual(
  parametrosDiscover(ESTADO_PADRAO, '2026-11-30'),
  { watch_region: 'BR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc' }));
teste('parametrosDiscover recentes com filtros', () => igual(
  parametrosDiscover({ servicos: [8, 119], genero: 28, ordem: 'recentes', busca: '' }, '2026-11-30'),
  { watch_region: 'BR', with_watch_monetization_types: 'flatrate', with_watch_providers: '8|119', with_genres: 28,
    sort_by: 'primary_release_date.desc', 'primary_release_date.lte': '2026-11-30', 'vote_count.gte': 10 }));
teste('parametrosDiscover avaliacao exige 100 votos', () =>
  igual(parametrosDiscover({ ...ESTADO_PADRAO, ordem: 'avaliacao' }, '2026-11-30')['vote_count.gte'], 100));
```

- [ ] **Step 2:** `npm test`. Esperado: falha (módulo `estado.js` não existe).
- [ ] **Step 3:** Implementar `js/estado.js`.
- [ ] **Step 4:** `npm test`. Esperado: `# pass 17`, `# fail 0`.
- [ ] **Step 5:** `git commit -m "feat: estado da lista na URL"`.

---

### Task 4: Filtros de serviço, gênero e ordenação

**Files:**
- Modify: `js/api.js`, `js/lista.js`, `index.html`, `css/style.css`

**Interfaces:**
- Consumes: `lerEstado`, `estadoParaQuery`, `parametrosDiscover` (Task 3); `listarFilmes`, `buscarTMDB` (Task 1); `criarCartao` (Task 2).
- Produces (`js/api.js`):
  - `async listarProvedores(): Array<{provider_id, provider_name, logo_path}>` — `/watch/providers/movie?watch_region=BR`, ordenado por `display_priority` crescente, primeiros 10.
  - `async listarGeneros(): Array<{id, name}>` — `/genre/movie/list`, retorna `genres`.
- Produces (`js/lista.js`): `async carregarLista(): void` — lê o estado de `location.search`, monta a grade da página 1 com `parametrosDiscover(estado, hojeISO())`.

- [ ] **Step 1:** Implementar `listarProvedores` e `listarGeneros`.
- [ ] **Step 2:** Em `index.html`/`lista.js`: coluna de filtros com checkboxes de serviço (logo `w45` + nome), `<select>` de gênero ("Todos" + lista), `<select>` de ordenação (Popularidade, Melhor avaliados, Mais recentes). Controles iniciam marcados conforme `lerEstado(location.search)`.
- [ ] **Step 3:** Ao mudar qualquer controle: montar novo `Estado` (busca `''`), `history.replaceState(null, '', 'index.html' + estadoParaQuery(estado))`, chamar `carregarLista()`. Sem botão "Aplicar".
- [ ] **Step 4: Checkpoint** — autor: marca Netflix → só filmes da Netflix e a URL muda; escolhe gênero e "Mais recentes" → nenhum filme com data futura; clica num cartão e volta (botão do navegador) → mesmos filtros marcados e mesma lista; recarrega a página com a URL filtrada → filtros mantidos.
- [ ] **Step 5:** `git commit -m "feat: filtros de serviço, gênero e ordenação"`.

---

### Task 5: Carregar mais, carregando, vazio e erros

**Files:**
- Modify: `js/lista.js`, `index.html`, `css/style.css`

**Interfaces:**
- Consumes: `ErroTMDB` (Task 1), `mostrarMensagem` (Task 2).
- Produces (`js/ui.js`): `mensagemDeErro(erro: unknown): string` — textos exatos:
  - `sem-chave` / `chave-invalida`: `"Chave da API não configurada ou inválida. Copie js/config.example.js para js/config.js e cole sua chave do TMDB."`
  - `rede`: `"Não foi possível conectar ao TMDB. Verifique sua internet."`
  - outros: `"Algo deu errado ao buscar os filmes."`

- [ ] **Step 1:** Botão "Carregar mais" abaixo da grade: busca `page + 1` e acrescenta cartões; some quando `page >= total_pages` ou `page >= 500`. Desabilitado enquanto carrega.
- [ ] **Step 2:** "Carregando..." na grade durante a página 1; `"Nenhum filme encontrado com esses filtros."` se `results` vazio; erro → `mostrarMensagem(grade, mensagemDeErro(e), { texto: 'Tentar novamente', aoClicar: carregarLista })`. Para `sem-chave`/`chave-invalida`, sem botão.
- [ ] **Step 3:** Respostas fora de ordem: se o usuário troca filtro antes da resposta anterior chegar, a resposta antiga é descartada (contador de requisição em `lista.js`).
- [ ] **Step 4: Checkpoint** — autor: clica "Carregar mais" 2x (60 filmes, sem duplicar a grade); combina filtros sem resultado → mensagem de vazio; renomeia `js/config.js` → mensagem de chave; põe chave errada → mesma mensagem; desliga a internet → mensagem de rede + "Tentar novamente" funciona ao religar. Restaurar `config.js`.
- [ ] **Step 5:** `git commit -m "feat: paginação e estados de carregamento e erro"`.

---

### Task 6: Página de detalhes

**Files:**
- Create: `filme.html`, `js/filme.js`
- Modify: `js/api.js`, `js/formatar.js`, `tests/formatar.test.js`, `css/style.css`

**Interfaces:**
- Consumes: `buscarTMDB`, `ErroTMDB` (Task 1); `urlImagem`, `formatarNota` (Task 2); `mostrarMensagem`, `mensagemDeErro`, `criarRodape` (Tasks 2, 5).
- Produces:
  - `js/api.js`: `async detalhesFilme(id: number): object` — `/movie/{id}` com `append_to_response: 'watch/providers'`.
  - `js/formatar.js`:
    - `formatarDuracao(minutos: number | null): string` — `135 → '2h 15min'`, `120 → '2h'`, `45 → '45min'`, `0`/`null → ''`.
    - `agruparProvedores(dadosBR: {flatrate?, rent?, buy?} | undefined): Array<{titulo: string, provedores: Array}>` — na ordem Assinatura (`flatrate`), Alugar (`rent`), Comprar (`buy`); grupos vazios omitidos; `undefined → []`.

- [ ] **Step 1: Testes que falham** em `tests/formatar.test.js`:

```js
teste('formatarDuracao', () => igual(
  [formatarDuracao(135), formatarDuracao(120), formatarDuracao(45), formatarDuracao(0), formatarDuracao(null)],
  ['2h 15min', '2h', '45min', '', '']));
teste('agruparProvedores ordem e vazios', () => igual(
  agruparProvedores({ buy: [{ provider_id: 2 }], flatrate: [{ provider_id: 8 }], rent: [] }),
  [{ titulo: 'Assinatura', provedores: [{ provider_id: 8 }] }, { titulo: 'Comprar', provedores: [{ provider_id: 2 }] }]));
teste('agruparProvedores sem dados BR', () => igual(agruparProvedores(undefined), []));
```

- [ ] **Step 2:** `npm test`. Esperado: 3 falhas novas.
- [ ] **Step 3:** Implementar `formatarDuracao`, `agruparProvedores`, `detalhesFilme`.
- [ ] **Step 4:** `npm test`. Esperado: `# pass 20`, `# fail 0`.
- [ ] **Step 5:** `filme.html` + `js/filme.js`: lê `id` de `location.search` (ausente/não numérico → `"Filme não encontrado."`); mostra backdrop `w1280` como fundo escurecido (sem backdrop: só gradiente), pôster `w342`, título, ano (4 primeiros caracteres de `release_date`, se houver), duração, gêneros, nota, sinopse (vazia → `"Sinopse não disponível."`); "Onde assistir" usa `agruparProvedores(dados['watch/providers'].results.BR)` com logos `w92`, e `[]` → `"Não disponível em streaming no Brasil no momento."`; link "← Voltar" com `history.back()` (se `history.length <= 1`, ir para `index.html`); `document.title = '{título} – CineStream'`; rodapé.
- [ ] **Step 6: Checkpoint** — autor abre um filme da lista e confere todos os campos; abre `filme.html?id=999999999` → mensagem de erro; abre `filme.html` sem id → "Filme não encontrado."; "← Voltar" restaura a lista filtrada.
- [ ] **Step 7:** `git commit -m "feat: página de detalhes do filme"`.

---

### Task 7: Busca

**Files:**
- Modify: `js/api.js`, `js/lista.js`, `index.html`, `css/style.css`

**Interfaces:**
- Consumes: `Estado`, `lerEstado`, `estadoParaQuery` (Task 3); `carregarLista` e "Carregar mais" (Tasks 4–5).
- Produces (`js/api.js`): `async buscarFilmes(texto: string, pagina = 1): {results, page, total_pages}` — `/search/movie` com `query`.

- [ ] **Step 1:** Implementar `buscarFilmes`.
- [ ] **Step 2:** Campo de busca no cabeçalho (`<form>`; Enter envia). Enviar texto não vazio (após `trim`) → estado com `busca` preenchida (filtros mantidos no estado), `history.pushState` com `estadoParaQuery`, `carregarLista()`. Enviar texto vazio = limpar.
- [ ] **Step 3:** `carregarLista()` em modo busca (`estado.busca !== ''`): usa `buscarFilmes`; desabilita os controles de filtro; mostra acima da grade: `Resultados para "{busca}"` + aviso `"Resultados da busca incluem filmes fora do streaming — veja 'Onde assistir' na página do filme."` + botão "Limpar busca" (remove `busca` da URL com `pushState`, mantém filtros, recarrega). Vazio → `"Nenhum filme encontrado para essa busca."`. "Carregar mais" funciona nos dois modos. O campo de busca mostra `estado.busca` ao carregar.
- [ ] **Step 4:** Ouvir `popstate` → `carregarLista()` e sincronizar controles (necessário porque a busca usa `pushState`).
- [ ] **Step 5: Checkpoint** — autor: busca "matrix" → resultados + aviso + filtros desabilitados; abre um resultado e volta → busca restaurada; "Limpar busca" → lista com os filtros anteriores; busca `amor & ódio` → URL e campo corretos; botão voltar do navegador após limpar → busca volta.
- [ ] **Step 6:** `npm test` uma última vez. Esperado: `# pass 20`, `# fail 0`.
- [ ] **Step 7:** `git commit -m "feat: busca de filmes"`.
