# Em alta, trailers e elenco Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tela inicial "Em alta" com o top 5 de filmes, trailers num player e elenco e equipe nas páginas de detalhes.

**Architecture:**
- As regras puras (escolher o trailer, resumir a equipe, os parâmetros das chamadas) ficam em `js/creditos.js` e em `js/api.js`, testadas no Node.
- O player é um `<dialog>` em `js/trailer.js`.
- O catálogo muda para `catalogo.html`, e a nova `index.html` + `js/inicio.js` é a tela inicial.
- Nenhuma mudança na Edge Function.

**Tech Stack:** HTML/CSS/JS puro; `"/c/Program Files/nodejs/node.exe" --test tests/`.

**Spec:** `docs/superpowers/specs/2026-11-30-em-alta-trailers-elenco-design.md`

## Global Constraints

- Detalhes: `append_to_response: 'watch/providers,videos,credits'`, `include_video_language: 'pt,en,null'`.
- Tela inicial:
  - `/discover/movie` com `parametrosDiscover(ESTADO_PADRAO, hoje)`, primeiros 5 resultados;
  - depois, para cada um, `/movie/{id}` com `append_to_response: 'watch/providers,videos'` e `include_video_language: 'pt,en,null'`.
- Player:
  - iframe `https://www.youtube-nocookie.com/embed/{key}?autoplay=1`, com `allow="autoplay; encrypted-media; picture-in-picture"` e `allowfullscreen`, **sem** `referrerpolicy`;
  - link "Assistir no YouTube ↗" para `https://www.youtube.com/watch?v={key}` (`target=_blank`, `rel=noopener`).
- Textos:
  - título: "Em alta nos streamings";
  - subtítulo: "Os filmes mais populares no TMDB agora, entre os disponíveis por assinatura no Brasil";
  - botões: "▶ Trailer" (tela inicial), "▶ Assistir trailer" (detalhes), "Ver catálogo completo →";
  - seções: "Elenco", "Equipe"; rótulos da equipe: "Criação", "Direção", "Roteiro", "Produção", "Produtoras".
- Cabeçalho, nesta ordem: Início (`index.html`) · Catálogo (`catalogo.html`) · ♥ Meus favoritos · busca (`action="catalogo.html"`) · conta. O link da página atual tem `aria-current="page"`.
- Limites: elenco 10, produção 3.

## Review Focus

1. **Fechar o player** (X, Esc ou clique fora) → o vídeo para de tocar, porque o iframe é removido, e o foco volta ao botão que abriu.
2. **Abrir o trailer, fechar e abrir de novo** → o mesmo trailer abre sem duplicar a janela.
3. **Links antigos depois da troca de endereço:** a busca de qualquer página leva a `catalogo.html?busca=…`; o "Voltar" de uma série aberta direto leva a `catalogo.html?tipo=serie`.
4. **Filme do top 5 sem trailer, ou com a chamada dele falhando** → o cartão aparece sem o botão de trailer e sem logos, e os outros funcionam.
5. **Ator sem foto ou produtora sem logo** → iniciais e nome, nunca imagem quebrada.

---

### Task 1: Regras puras (trailer, equipe, parâmetros)

**Files:** Create `js/creditos.js`, `tests/creditos.test.js` · Modify `js/api.js`, `tests/api.test.js`

**Interfaces (Produces):**
- `creditos.js`:
  - `escolherTrailer(videos?: Array): string | null` devolve a `key`, conforme a prioridade do spec:
    1. Trailer pt-BR;
    2. Trailer pt;
    3. Trailer en;
    4. qualquer Trailer;
    5. Teaser na mesma ordem;

    sempre só YouTube e, em cada nível, `official` primeiro.
  - `resumirEquipe(titulo): Array<{ rotulo: string, nomes: string[], logos?: Array<{nome, logo_path}> }>` na ordem Criação, Direção, Roteiro, Produção, Produtoras.
    - `logos` só em Produtoras, onde `nomes` são os nomes das empresas.
    - `Executive Producer` conta em Produção só quando `titulo.tipo === 'serie'`.
    - Nomes sem repetição; Produção com no máximo 3.
  - `elencoPrincipal(titulo): Array<{ nome, personagem, foto_path }>`, com até 10 itens de `credits.cast`.
  - `iniciais(nome): string` → as duas primeiras iniciais, em maiúsculas.
- `api.js`:
  - `PARAMETROS_DETALHES = { append_to_response: 'watch/providers,videos,credits', include_video_language: 'pt,en,null' }`, usado por `detalhesTitulo`;
  - `async destaqueFilme(id)` → `normalizar(await buscarTMDB('/movie/' + id, { append_to_response: 'watch/providers,videos', include_video_language: 'pt,en,null' }), 'filme')`.

- [ ] **Step 1: Testes que falham** (`tests/creditos.test.js`):

```js
const v = (key, extra) => ({ key, site: 'YouTube', type: 'Trailer', iso_639_1: 'en', iso_3166_1: 'US', official: false, ...extra });
test('escolherTrailer prefere pt-BR oficial', () => assert.equal(escolherTrailer([
  v('en1', { official: true }), v('pt-pt', { iso_639_1: 'pt', iso_3166_1: 'PT', official: true }),
  v('br', { iso_639_1: 'pt', iso_3166_1: 'BR' }), v('br-of', { iso_639_1: 'pt', iso_3166_1: 'BR', official: true }),
]), 'br-of'));
test('escolherTrailer: pt de Portugal antes de inglês', () => assert.equal(escolherTrailer([v('en1', { official: true }), v('pt-pt', { iso_639_1: 'pt', iso_3166_1: 'PT' })]), 'pt-pt'));
test('escolherTrailer: Trailer antes de Teaser, só YouTube', () => assert.equal(escolherTrailer([
  v('teaser-br', { type: 'Teaser', iso_639_1: 'pt', iso_3166_1: 'BR' }), v('vimeo', { site: 'Vimeo' }), v('en'),
]), 'en'));
test('escolherTrailer: só teaser ainda serve', () => assert.equal(escolherTrailer([v('t', { type: 'Teaser' })]), 't'));
test('escolherTrailer: nada', () => assert.deepStrictEqual([escolherTrailer([]), escolherTrailer(undefined), escolherTrailer([v('x', { type: 'Clip' })])], [null, null, null]));

test('resumirEquipe filme', () => assert.deepStrictEqual(resumirEquipe({
  tipo: 'filme',
  credits: { crew: [
    { name: 'Lana', job: 'Director' }, { name: 'Lilly', job: 'Director' }, { name: 'Lana', job: 'Screenplay' },
    { name: 'Joel', job: 'Producer' }, { name: 'A', job: 'Producer' }, { name: 'B', job: 'Producer' }, { name: 'C', job: 'Producer' },
    { name: 'Exec', job: 'Executive Producer' }, { name: 'Lana', job: 'Writer' },
  ] },
  production_companies: [{ name: 'Warner', logo_path: '/w.png' }, { name: 'Village', logo_path: null }],
}), [
  { rotulo: 'Direção', nomes: ['Lana', 'Lilly'] },
  { rotulo: 'Roteiro', nomes: ['Lana'] },
  { rotulo: 'Produção', nomes: ['Joel', 'A', 'B'] },
  { rotulo: 'Produtoras', nomes: ['Warner', 'Village'], logos: [{ nome: 'Warner', logo_path: '/w.png' }, { nome: 'Village', logo_path: null }] },
]));
test('resumirEquipe série: criação e produtor executivo, grupos vazios somem', () => assert.deepStrictEqual(resumirEquipe({
  tipo: 'serie', created_by: [{ name: 'Vince' }], credits: { crew: [{ name: 'Exec', job: 'Executive Producer' }] }, production_companies: [],
}), [{ rotulo: 'Criação', nomes: ['Vince'] }, { rotulo: 'Produção', nomes: ['Exec'] }]));
test('resumirEquipe sem dados', () => assert.deepStrictEqual(resumirEquipe({ tipo: 'filme' }), []));

test('elencoPrincipal limita a 10 e renomeia campos', () => {
  const cast = Array.from({ length: 12 }, (_, i) => ({ name: `Ator ${i}`, character: `P${i}`, profile_path: i ? `/f${i}.jpg` : null }));
  const r = elencoPrincipal({ credits: { cast } });
  assert.deepStrictEqual([r.length, r[0], r[9].nome], [10, { nome: 'Ator 0', personagem: 'P0', foto_path: null }, 'Ator 9']);
  assert.deepStrictEqual(elencoPrincipal({}), []);
});
test('iniciais', () => assert.deepStrictEqual(['Keanu Reeves', 'Zendaya', '', 'ana maria braga'].map(iniciais), ['KR', 'Z', '?', 'AM']));
```

  Em `tests/api.test.js`:

```js
test('PARAMETROS_DETALHES pede trailer e créditos em pt e en', () => {
  const url = new URL(montarUrl('/movie/603', PARAMETROS_DETALHES, BASE));
  assert.deepStrictEqual([url.searchParams.get('append_to_response'), url.searchParams.get('include_video_language')],
    ['watch/providers,videos,credits', 'pt,en,null']);
});
```

- [ ] **Step 2–4:** Rodar → falha; implementar; rodar → `# pass 70`.
- [ ] **Step 5:** Commit `"feat: regras de trailer, elenco e equipe"`.

### Task 2: Catálogo muda para `catalogo.html`; cabeçalho novo

**Files:**
- Rename `index.html` → `catalogo.html`
- Modify `js/lista.js`, `js/detalhes.js`, `filme.html`, `serie.html`, `favoritos.html`, `catalogo.html`, `css/style.css`

- [ ] **Step 1:** `git mv index.html catalogo.html`. Em `lista.js`: `irPara` usa `'catalogo.html' + query`, e o comentário do topo é atualizado. Em `detalhes.js`, o "Voltar" sem histórico usa `catalogo.html` / `catalogo.html?tipo=serie`.
- [ ] **Step 2:** Em todas as páginas:
  - a busca passa a ter `action="catalogo.html"`, e os comentários são atualizados;
  - o `nav.acoes-cabecalho` ganha `<a class="link-nav" href="index.html">Início</a>` e `<a class="link-nav" href="catalogo.html">Catálogo</a>` antes de "♥ Meus favoritos";
  - `aria-current="page"` fica no link da própria página (Catálogo em `catalogo.html`, Meus favoritos em `favoritos.html`).
- [ ] **Step 3:** `grep -rn "index\.html" js/*.js *.html` deve mostrar só os links "Início" e o logo, o `conta.js` (padrão do `irParaLogin`) e o `navegacao.js` (padrão do `destinoSeguro`). Testes `# pass 70`. Commit `"refactor: catálogo passa a ser catalogo.html"`.

  O `index.html` fica temporariamente inexistente até a Task 4. Aceitável dentro da branch.

### Task 3: Player e detalhes com trailer, elenco e equipe

**Files:** Create `js/trailer.js` · Modify `js/detalhes.js`, `js/api.js`, `css/style.css`

**Interfaces (Produces, `trailer.js`):** `abrirTrailer(chave: string, titulo: string, botaoOrigem?: HTMLElement): void`.
- Usa um único `<dialog class="player-trailer">`, criado na primeira vez e reaproveitado depois.
- A cada abertura, coloca um iframe novo.
- No evento `close` (que cobre o X, a tecla Esc e o clique no fundo, via `dialog.close()`), remove o iframe e chama `botaoOrigem?.focus()`.
- `criarBotaoTrailer(chave, titulo, texto)` → `<button class="botao-trailer">`, que chama `abrirTrailer` passando a si mesmo.

- [ ] **Step 1:** `detalhesTitulo` passa a usar `PARAMETROS_DETALHES` (Task 1).
- [ ] **Step 2:** `detalhes.js`:
  - se `escolherTrailer(titulo.videos?.results)` existir, o `.linha-titulo` ganha `criarBotaoTrailer(chave, titulo.title, '▶ Assistir trailer')`;
  - depois de "Onde assistir", vêm as seções **Elenco** (`.elenco`, com rolagem horizontal; cada item tem foto `w185` ou `<span class="sem-foto">iniciais</span>`, nome e personagem) e **Equipe** (`<dl class="equipe">` com `dt` = rótulo e `dd` = nomes; Produtoras com logos `w92` quando houver, senão o nome);
  - cada seção só aparece se tiver conteúdo.
- [ ] **Step 3:** CSS do player:
  - fundo escurecido (`::backdrop`);
  - iframe 16:9 com largura até 960px;
  - X no canto, link do YouTube abaixo.

  CSS de `.elenco`, `.sem-foto`, `.equipe` e `.botao-trailer`, na paleta.
- [ ] **Step 4:** `node --check` + testes `# pass 70`. Verificação ao vivo, com login de teste indisponível: rodar `escolherTrailer` sobre a resposta real do TMDB não é possível sem token, então essa conferência fica para o checkpoint do autor. Commit `"feat: trailer, elenco e equipe nos detalhes"`.

### Task 4: Tela inicial "Em alta"

**Files:** Create `index.html`, `js/inicio.js` · Modify `css/style.css`

- [ ] **Step 1:** `index.html`:
  - o mesmo cabeçalho, com Início em `aria-current`;
  - `<main class="pagina-inicio">` com `<h1>`, `<p class="subtitulo">`, `<div id="top5" class="top5">` e `<a class="ver-catalogo" href="catalogo.html">Ver catálogo completo →</a>`.
- [ ] **Step 2:** `inicio.js`:
  - `await iniciarPagina()`;
  - `listarTitulos('filme', parametrosDiscover(ESTADO_PADRAO, hojeISO()))` → os 5 primeiros;
  - cada um vira `criarCartao(filme)` com `<span class="posicao">N</span>` e uma linha `.disponibilidade` "Verificando...";
  - depois, `Promise.all` com `destaqueFilme(id)` para cada um. Em caso de sucesso, aparecem os logos (`situacaoStreaming`) e, se houver trailer, `criarBotaoTrailer(chave, title, '▶ Trailer')` no cartão. Em caso de falha, a linha fica vazia;
  - erro no `/discover` → `mostrarMensagem` com "Tentar novamente" (exceto `erroDeSessao`);
  - rodapé `criarRodape()`.
  - `hojeISO` passa a ser exportado de `estado.js`, que já tem a regra de datas, e é reaproveitado por `lista.js` (que hoje tem sua própria cópia).
- [ ] **Step 3:** CSS:
  - `.top5` com 5 colunas no desktop e 2 colunas abaixo de 700px;
  - `.posicao` com um número grande em gradiente, sobre o canto do pôster;
  - `.subtitulo` e `.ver-catalogo`.
- [ ] **Step 4:** `node --check` + testes `# pass 70` (+1 se houver teste de `hojeISO`). Commit `"feat: tela inicial Em alta"`.
- [ ] **Step 5: Checkpoint (autor), no site publicado depois do merge e do push:**
  - entrar → aparece a tela "Em alta" com 5 filmes e trailers;
  - abrir e fechar um trailer (o som para);
  - "Ver catálogo completo";
  - abrir um filme e uma série → trailer, elenco e equipe;
  - buscar pelo cabeçalho de outra página.
