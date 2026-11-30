# Favoritos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Favoritar filmes e ver uma página "Meus favoritos" que mostra, para cada um, se ainda está em streaming no Brasil.

**Architecture:** Um módulo puro `js/favoritos.js` (armazenamento injetável, testável no Node) cuida dos dados. `ui.js` ganha o botão de coração. O cartão vira um contêiner com o link e o botão. A nova página `favoritos.html` + `js/pagina-favoritos.js` monta a grade e consulta a disponibilidade com no máximo 5 chamadas ao mesmo tempo.

**Tech Stack:** HTML/CSS/JS puro; `node --test tests/` (Node em `C:\Program Files\nodejs\`, fora do PATH do bash).

**Spec:** `docs/superpowers/specs/2026-11-30-favoritos-design.md`

## Global Constraints

- Chave do localStorage: `cinestream:favoritos:v1`; cópia de segurança: `cinestream:favoritos:v1:backup:<data ISO>` (uma por ocorrência).
- Formato de cada item: `{ tipo: 'filme', id, title, poster_path, vote_average, vote_count, adicionadoEm }`.
- Textos exatos:
  - vazio: `"Você ainda não tem favoritos. Toque no ♡ de um filme para guardar aqui."`
  - sem streaming: `"Não está em streaming no momento"`
  - carregando: `"Verificando..."`
  - falha: `"Não foi possível verificar"`
  - dados corrompidos: `"Seus favoritos salvos estavam com problema e não puderam ser lidos. Uma cópia será guardada antes de qualquer mudança."`
  - rótulos do botão: `aria-label` "Adicionar aos favoritos" / "Remover dos favoritos".
- Só `flatrate` conta como streaming. Concorrência máxima de 5 nas consultas de disponibilidade.
- O botão de coração nunca fica dentro de um `<a>`. Dados da API são escritos só com `textContent`.

## Review Focus

1. Abrir um favorito, desfavoritar na página dele e voltar → o cartão sumiu de "Meus favoritos" e o (N) diminuiu.
2. Favoritar na lista, abrir o filme, voltar → o coração continua ♥ (bfcache + `pageshow`).
3. Valor corrompido no localStorage + favoritar → o valor antigo fica guardado em `:backup` antes de ser sobrescrito.
4. Erro de chave/rede em "Meus favoritos" → os cartões continuam visíveis e as linhas mostram "Não foi possível verificar".
5. Clicar no coração dentro do cartão → não abre a página do filme.

---

### Task 1: Módulo `favoritos.js` e chamada de disponibilidade

**Files:** Create `js/favoritos.js`, `tests/favoritos.test.js` · Modify `js/api.js`

**Interfaces (Produces):**
- `lerFavoritos(armazenamento = globalThis.localStorage): { favoritos: Item[], corrompido: boolean }`, ordenado por `adicionadoEm` do mais novo para o mais velho. Itens sem `id` inteiro ou sem `title` string são descartados. Valor ausente → `{ favoritos: [], corrompido: false }`.
- `ehFavorito(id: number, armazenamento?): boolean`
- `alternarFavorito(filme, agora: string, armazenamento?): boolean`. Se o valor guardado estava corrompido, copia o texto original para a chave `:backup` antes de gravar (só se ainda não existir um backup).
- `situacaoStreaming(dadosBR): { disponivel: boolean, provedores: Array }`, usando `flatrate`.
- `async emParalelo(itens, limite, fn): Array` com resultados na ordem original. Se `fn` lançar um erro, ele se propaga (quem chama trata).
- `api.js`: `provedoresFilme(id): Promise<object>` faz `GET /movie/{id}/watch/providers` e devolve `results.BR` (ou `undefined`).

- [ ] **Step 1: Testes que falham** (`tests/favoritos.test.js`; o armazenamento falso é `{ dados: new Map(), getItem(k){return this.dados.has(k)?this.dados.get(k):null}, setItem(k,v){this.dados.set(k,String(v))} }`):

```js
const filme = (id, extra = {}) => ({ id, title: `F${id}`, poster_path: '/p.jpg', vote_average: 7, vote_count: 10, ...extra });
test('lerFavoritos vazio', () => assert.deepStrictEqual(lerFavoritos(novo()), { favoritos: [], corrompido: false }));
test('alternarFavorito adiciona e remove', () => {
  const a = novo();
  assert.equal(alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a), true);
  assert.equal(ehFavorito(1, a), true);
  assert.equal(alternarFavorito(filme(1), '2026-11-30T11:00:00Z', a), false);
  assert.equal(ehFavorito(1, a), false);
});
test('item guardado tem só os campos do formato', () => {
  const a = novo();
  alternarFavorito(filme(1, { overview: 'x', genre_ids: [1] }), '2026-11-30T10:00:00Z', a);
  assert.deepStrictEqual(lerFavoritos(a).favoritos, [{ tipo: 'filme', id: 1, title: 'F1', poster_path: '/p.jpg', vote_average: 7, vote_count: 10, adicionadoEm: '2026-11-30T10:00:00Z' }]);
});
test('lerFavoritos ordena do mais novo', () => {
  const a = novo();
  alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a);
  alternarFavorito(filme(2), '2026-11-30T12:00:00Z', a);
  assert.deepStrictEqual(lerFavoritos(a).favoritos.map((f) => f.id), [2, 1]);
});
test('item com problema é ignorado sozinho', () => {
  const a = novo(); a.setItem(CHAVE, JSON.stringify([{ id: 'x', title: 'ruim' }, { tipo: 'filme', id: 2, title: 'F2', adicionadoEm: '2026-11-30T10:00:00Z' }]));
  const r = lerFavoritos(a);
  assert.deepStrictEqual([r.favoritos.map((f) => f.id), r.corrompido], [[2], false]);
});
test('JSON quebrado: lista vazia, corrompido, backup antes de gravar', () => {
  const a = novo(); a.setItem(CHAVE, '{quebrado');
  assert.deepStrictEqual(lerFavoritos(a), { favoritos: [], corrompido: true });
  alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a);
  assert.equal(a.getItem(CHAVE + ':backup'), '{quebrado');
  assert.equal(ehFavorito(1, a), true);
});
test('situacaoStreaming', () => {
  assert.deepStrictEqual(situacaoStreaming(undefined), { disponivel: false, provedores: [] });
  assert.deepStrictEqual(situacaoStreaming({ rent: [{ provider_id: 2 }] }), { disponivel: false, provedores: [] });
  assert.deepStrictEqual(situacaoStreaming({ flatrate: [{ provider_id: 8 }] }), { disponivel: true, provedores: [{ provider_id: 8 }] });
});
test('emParalelo respeita o limite e a ordem', async () => {
  let ativos = 0, maximo = 0;
  const r = await emParalelo([30, 10, 20, 5, 15, 1, 8], 3, async (ms) => {
    ativos++; maximo = Math.max(maximo, ativos);
    await new Promise((ok) => setTimeout(ok, ms));
    ativos--; return ms * 2;
  });
  assert.deepStrictEqual([r, maximo <= 3], [[60, 20, 40, 10, 30, 2, 16], true]);
});
```

`CHAVE` é exportado de `favoritos.js` (`export const CHAVE = 'cinestream:favoritos:v1'`).

- [ ] **Step 2:** `node --test tests/`. Esperado: falha (módulo inexistente).
- [ ] **Step 3:** Implementar `favoritos.js` e `provedoresFilme`.
- [ ] **Step 4:** `node --test tests/`. Esperado: `# pass 39`, `# fail 0`.
- [ ] **Step 5:** Commit `"feat: módulo de favoritos"`.

### Task 2: Coração nos cartões e na página do filme; cabeçalho

**Files:** Modify `js/ui.js`, `js/lista.js`, `js/filme.js`, `index.html`, `filme.html`, `css/style.css`

**Interfaces (Produces, `ui.js`):**
- `criarBotaoFavorito(filme, aoMudar?: (favorito: boolean) => void): HTMLButtonElement` com `class="coracao"`, `data-favorito-id`, `aria-pressed`, ♡/♥ e `aria-label`. O clique chama `alternarFavorito(filme, new Date().toISOString())` e `aoMudar`.
- `atualizarCoracoes(raiz = document): void` relê `ehFavorito` para cada `[data-favorito-id]`.
- `criarCartao(filme, aoMudarFavorito?)` passa a devolver `<div class="cartao">` contendo `<a class="cartao-link">` (pôster, título, nota) e o botão de coração (irmão do link).

- [ ] **Step 1:** Implementar o que está acima. O CSS move o visual de `.cartao` (borda, hover) para o contêiner e `.cartao-link`; `.coracao` fica posicionado no canto superior direito do pôster (`position: absolute` no `.cartao`, que ganha `position: relative`).
- [ ] **Step 2:** `filme.js`: botão de coração ao lado do `h1` (passando o objeto de detalhes, que tem os mesmos campos).
- [ ] **Step 3:** `lista.js` e `filme.js`: `window.addEventListener('pageshow', () => atualizarCoracoes())`.
- [ ] **Step 4:** Cabeçalho das páginas: link `<a class="link-favoritos" href="favoritos.html">♥ Meus favoritos</a>`. `filme.html` ganha o mesmo formulário de busca do index, com `action="index.html" method="get"` e `name="busca"` (o envio nativo leva para `index.html?busca=...`; no index, `lista.js` já intercepta o submit). Adicionar também `action="index.html"` ao formulário do index, para funcionar mesmo sem JS.
- [ ] **Step 5:** `node --check js/*.js` (cada arquivo) e `node --test tests/`. Esperado: sem erros, `# pass 39`.
- [ ] **Step 6:** Commit `"feat: botão de favorito nos cartões e na página do filme"`.

### Task 3: Página "Meus favoritos"

**Files:** Create `favoritos.html`, `js/pagina-favoritos.js` · Modify `css/style.css`

**Interfaces (Consumes):** `lerFavoritos`, `situacaoStreaming`, `emParalelo` (Task 1); `provedoresFilme` (Task 1); `criarCartao`, `criarRodape`, `mostrarMensagem`, `mensagemDeErro`, `erroDeChave` (`ui.js`); `urlImagem` (`formatar.js`).

- [ ] **Step 1:** `favoritos.html`: mesmo cabeçalho do `filme.html`; `<main class="pagina-favoritos">` com `<h1 id="titulo-favoritos">`, `<div id="aviso-favoritos" hidden>` e `<div id="grade">`; o rodapé é adicionado pelo JS.
- [ ] **Step 2:** `pagina-favoritos.js`, função `montarPagina()` com contador `montagemAtual`:
  - Lê os favoritos e mostra o título "Meus favoritos (N)".
  - Se `corrompido`, mostra o aviso de dados corrompidos.
  - Se não houver favoritos, mostra a mensagem de vazio na grade.
  - Para cada favorito, cria `criarCartao(fav, aoMudar)` com uma `<div class="disponibilidade">Verificando...</div>` no fim; `aoMudar(false)` remove o cartão e atualiza o (N) (e mostra a mensagem de vazio quando chegar a 0).
  - Depois chama `emParalelo(favoritos, 5, ...)`. Cada chamada trata o próprio erro (`try/catch` dentro de `fn`) e escreve na linha: logos `w45` (ou o nome, sem logo) quando disponível, "Não está em streaming no momento" (`class="indisponivel"`) ou "Não foi possível verificar".
  - Se algum erro for de chave, mostra uma vez no aviso do topo `mensagemDeErro(erro)`.
  - Respostas de uma montagem antiga não escrevem nada.
- [ ] **Step 3:** `window.addEventListener('pageshow', (e) => { if (e.persisted) montarPagina(); })` e a chamada inicial `montarPagina()`.
- [ ] **Step 4:** CSS de `.disponibilidade` (logos de 22px, texto pequeno), `.indisponivel` (cor `--texto-fraco`) e `.aviso-favoritos`.
- [ ] **Step 5:** `node --check` + `node --test tests/`. Esperado: `# pass 39`.
- [ ] **Step 6:** Commit `"feat: página Meus favoritos com disponibilidade"`.
- [ ] **Step 7: Checkpoint (autor):** favoritar 3 filmes (um deles pela busca, de preferência um antigo); abrir "Meus favoritos" e ver os logos ou o aviso; desfavoritar ali; abrir um favorito, desfavoritar na página dele e voltar (o cartão some); conferir que o coração não abre o filme.
