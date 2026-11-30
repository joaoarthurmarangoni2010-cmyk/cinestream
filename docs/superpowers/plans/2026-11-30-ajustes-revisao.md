# Ajustes da revisão Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir os 8 pontos menores da revisão final do CineStream.

**Architecture:** Lógica nova vira funções puras testadas (`estado.js`, `formatar.js`, `ui.js`); `lista.js`/`filme.js` só chamam essas funções.

**Tech Stack:** HTML/CSS/JS puro; testes `node --test tests/` (Node em `C:\Program Files\nodejs\`).

**Spec:** `docs/superpowers/specs/2026-11-30-ajustes-revisao-design.md`

## Global Constraints

- Sem dependências npm. Textos em português. Dados da API sempre via `textContent`.
- Texto de erro genérico exato: `"Algo deu errado ao falar com o TMDB."`

## Review Focus

1. URL com serviço inválido + busca ativa → a limpeza de serviços não pode apagar a busca.
2. "Carregar mais" depois de muitos repetidos → o botão continua funcionando mesmo se uma página vier toda repetida.
3. `document.referrer` vazio (link aberto direto) → "Voltar" vai para `index.html`.

---

### Task 1: Funções puras novas (itens 3, 4, 5, 6, 7)

**Files:** Modify `js/estado.js`, `js/formatar.js`, `js/ui.js`, `tests/estado.test.js`, `tests/formatar.test.js`, `tests/ui.test.js`

**Interfaces (Produces):**
- `estado.js`: `manterServicos(estado: Estado, idsValidos: number[]): Estado` devolve uma cópia só com os serviços válidos, sem mexer nos outros campos. `lerEstado` aplica `trim()` em `busca`.
- `formatar.js`: `semRepetidos(filmes: Array<{id}>, idsJaMostrados: Set<number>): Array` filtra os filmes já mostrados e também os repetidos dentro da própria lista; adiciona os ids novos ao Set.
- `ui.js`: `veioDoApp(referrer: string, origem: string): boolean` devolve true se o referrer começar com `origem + '/'`. `mensagemDeErro` usa o texto genérico novo.

- [ ] **Step 1: Testes que falham**

```js
// estado.test.js
test('lerEstado apara a busca', () => assert.deepStrictEqual(lerEstado('?busca=%20%20').busca, ''));
test('manterServicos tira ids desconhecidos e mantém o resto', () => assert.deepStrictEqual(
  manterServicos({ servicos: [8, 999], genero: 28, ordem: 'recentes', busca: 'x' }, [8, 119]),
  { servicos: [8], genero: 28, ordem: 'recentes', busca: 'x' }));
// formatar.test.js
test('semRepetidos', () => {
  const vistos = new Set([1]);
  assert.deepStrictEqual(semRepetidos([{ id: 1 }, { id: 2 }, { id: 2 }, { id: 3 }], vistos).map((f) => f.id), [2, 3]);
  assert.deepStrictEqual([...vistos].sort(), [1, 2, 3]);
});
// ui.test.js — atualizar os 2 asserts do texto genérico para 'Algo deu errado ao falar com o TMDB.' e:
test('veioDoApp', () => {
  assert.equal(veioDoApp('http://127.0.0.1:5500/index.html?genero=28', 'http://127.0.0.1:5500'), true);
  assert.equal(veioDoApp('https://google.com/', 'http://127.0.0.1:5500'), false);
  assert.equal(veioDoApp('', 'http://127.0.0.1:5500'), false);
  assert.equal(veioDoApp('http://127.0.0.1:55001/x', 'http://127.0.0.1:5500'), false);
});
```

- [ ] **Step 2:** `node --test tests/`. Esperado: falhas (exports ausentes, texto antigo).
- [ ] **Step 3:** Implementar as funções.
- [ ] **Step 4:** `node --test tests/`. Esperado: `# pass 31`, `# fail 0`.
- [ ] **Step 5:** Commit `"fix: funções para serviços válidos, repetidos, voltar e busca vazia"`.

### Task 2: Ligar nas páginas (itens 1, 2, 3, 4, 6, 8)

**Files:** Modify `js/lista.js`, `js/filme.js`

**Interfaces (Consumes):** as funções da Task 1.

- [ ] **Step 1:** `lista.js`: `irPara` retorna sem fazer nada se `estadoParaQuery(estado) === location.search`. `carregarMais` ganha `if (minhaRequisicao !== requisicaoAtual) return;` no início do `catch`. Um `const idsMostrados = new Set()` é zerado em `carregarLista` e alimentado por `semRepetidos` nas duas funções. Em `carregarMais`, se depois de filtrar não sobrar nenhum filme novo, o botão continua visível (paginação normal). Em `montarFiltros`, depois de montar, calcula `manterServicos(lerEstado(location.search), idsDosCheckboxes)`; se `servicos` mudou, chama `irPara(..., { novaEntrada: false })` e `carregarLista()`.
- [ ] **Step 2:** `filme.js`: o "Voltar" usa `history.back()` só se `veioDoApp(document.referrer, location.origin)`, senão segue o link para `index.html`. O backdrop usa `url("${encodeURI(fundo)}")`.
- [ ] **Step 3:** `node --check js/lista.js js/filme.js` e `node --test tests/`. Esperado: sem erros, `# pass 31`.
- [ ] **Step 4:** Commit `"fix: aplica ajustes da revisão nas páginas"`.
- [ ] **Step 5: Checkpoint (autor):** abrir `index.html?servicos=999` (o serviço inválido some da URL e a lista aparece); buscar "matrix" duas vezes e apertar voltar uma vez (sai da busca); abrir `filme.html?id=603` direto numa aba nova e clicar em "← Voltar" (vai para a lista).
