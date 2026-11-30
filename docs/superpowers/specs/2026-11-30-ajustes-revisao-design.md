# Ajustes da revisão — Design curto

Data: 2026-11-30 · Etapa 1 de 4 (depois: favoritos → séries → contas/login + publicação)

**Intenção:** limpar os 8 pontos pequenos que a revisão final do CineStream apontou, antes de o app crescer. Projeto de estudo: cada correção deve ser pequena e legível.

**Abordagens:** só uma sensata, com uma correção pontual por item. Reescrever `lista.js` em partes menores ficou de fora, porque seria uma mudança grande sem ganho para quem usa o app.

**Correções** (o que tiver lógica pura ganha teste no Node; o resto é conferido no navegador):

| # | Problema | Correção | Teste |
|---|---|---|---|
| 1 | Falha do "Carregar mais" depois de trocar o filtro deixa "Falhou" no botão da lista nova | No `catch` de `carregarMais`, ignorar a falha se a requisição já for velha | manual |
| 2 | Repetir a mesma busca empilha entradas iguais no histórico | `irPara` não chama `pushState` se a query não mudou | manual |
| 3 | Serviço na URL que não é um dos 10 checkboxes filtra sem aparecer | `manterServicos(estado, idsValidos)` em `estado.js`; ao montar os filtros, limpa a URL e recarrega se mudou | Node |
| 4 | "Carregar mais" pode repetir um filme | `semRepetidos(filmes, idsJaMostrados)` em `formatar.js` | Node |
| 5 | Texto de erro genérico fala só de "filmes" | Novo texto: "Algo deu errado ao falar com o TMDB." | Node |
| 6 | "← Voltar" pode sair do app | `veioDoApp(referrer, origem)` em `ui.js`: só usa `history.back()` se a página anterior for do próprio site | Node |
| 7 | `?busca=%20` entra numa busca vazia | `lerEstado` aplica `trim()` na busca | Node |
| 8 | `backdrop_path` sem escape no `url()` do CSS | `encodeURI` antes de montar o `url("...")` | manual |

**Não faz parte:** mudanças visuais e funções novas.
