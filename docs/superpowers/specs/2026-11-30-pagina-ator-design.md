# Página do ator — Design curto

Data: 2026-11-30 · 2ª de 4 melhorias

**Intenção:** clicar num ator do elenco e ver **só o que dá para assistir agora** (assinatura no Brasil) com ele, filmes e séries em destaque (decisão do autor).

**Abordagens:** (A, escolhida) filmes pelo `/discover/movie?with_cast=` (já filtra streaming BR) + séries da lista do ator conferidas uma a uma (máx. 5 em paralelo); (B) conferir todos os títulos um a um — lento e caro para atores com muitos filmes.

**Design:**
- Intermediário: aceitar também `^/person/\d+$` (autor cola o `index.ts` de novo e faz deploy).
- `ator.html?id=` + `js/ator.js`, login obrigatório como as outras páginas:
  - topo: foto (`w185`, ou iniciais), nome, biografia curta (até 400 caracteres + "ler mais"; se vazia em pt-BR, busca em inglês; se vazia nas duas, não mostra);
  - **Filmes para assistir agora (N):** `/discover/movie` com `parametrosDiscover(ESTADO_PADRAO, hoje)` + `with_cast`, até 3 páginas (60 filmes), cartões com coração;
  - **Séries para assistir agora (N):** de `combined_credits.cast` com `media_type === 'tv'`, sem talk shows/jornal (gêneros 10767 e 10763) e sem participações como si mesmo ("Self", "Himself", "Herself"), sem repetir, mais populares primeiro, no máximo 30 conferidas; mostra só as que têm `flatrate` no Brasil;
  - seção vazia → "Nada disponível em streaming agora."; ator sem nada nas duas → uma frase só.
- Elenco nos detalhes: cada ator vira link para `ator.html?id=`.
- Funções puras testadas: `seriesParaConferir(creditos)`, `resumirBiografia(texto, limite)`, `caminhoPermitido('/person/…')`.

**Não-objetivos:** carreira completa, equipe (diretores) com página própria, títulos para alugar/comprar.
