# Em alta, trailers e elenco — Design

Data: 2026-11-30 · Próximo ciclo depois de "contas e publicação"

## Intenção e o porquê

O autor quer três coisas no CineStream (projeto de estudo publicado):
1. **Ver trailers** de filmes e séries.
2. **Ver quem fez cada título**: as produtoras, a equipe por trás da produção e o elenco.
3. **Uma tela de entrada "Em alta"** com **um único top 5 de filmes** (sem séries), juntando todos os serviços de streaming. Ela **abre toda vez** que alguém entra no site.

## Objetivos

- Página inicial (`index.html`) com os 5 filmes mais populares agora entre os disponíveis por assinatura no Brasil. Cada um tem posição, pôster, título, nota, logos de onde assistir e o botão **▶ Trailer**.
- O catálogo com filtros continua igual, mas muda de endereço para `catalogo.html`.
- Na página de detalhes de filmes e séries:
  - botão **▶ Assistir trailer**;
  - seção **Elenco** com foto, nome e personagem;
  - seção **Equipe**: direção, roteiro, produção e produtoras (com logo); nas séries, também a criação.
- Trailer tocando por cima da página, sem sair do site.

## Não-objetivos

- Ranking oficial dos serviços ("Top 10 da Netflix"). O TMDB não fornece esse dado. Ver "Restrições".
- Top 5 por serviço, ou top 5 de séries (decisão do autor: um único top 5, só de filmes).
- Página própria de cada ator ou pessoa da equipe, e filmografia.
- Lista de todos os vídeos (bastidores, cenas): só um trailer por título.

## Anti-objetivos

- Botão de trailer que não toca nada. Sem trailer disponível, o botão não aparece.
- Links que levam para páginas quebradas depois da troca de endereço do catálogo.
- O vídeo continuar tocando (com som) depois que o player é fechado.
- A tela inicial demorar muito ou ficar em branco quando uma das chamadas falha.

## Restrições

- **"Top 5" = popularidade do TMDB**, não o ranking dos serviços. Essa popularidade é **mundial**; só o filtro "disponível por assinatura no Brasil" é brasileiro. O subtítulo da tela deixa isso claro: "Os filmes mais populares no TMDB agora, entre os disponíveis por assinatura no Brasil".
- Tudo passa pelo intermediário `tmdb` do Supabase, que só aceita caminhos de uma lista. Os dados novos cabem nos caminhos já permitidos:
  - **Detalhes:** `/movie/{id}` e `/tv/{id}` com `append_to_response=watch/providers,videos,credits` e `include_video_language=pt,en,null`. É uma chamada por página; o intermediário não restringe parâmetros.
  - **Tela inicial:**
    - `/discover/movie` (os mesmos parâmetros do catálogo, ordenado por popularidade) para pegar os 5;
    - depois `/movie/{id}` com `append_to_response=watch/providers,videos` **e `include_video_language=pt,en,null`** para cada um: 5 chamadas, em paralelo. Sem esse parâmetro, o `language=pt-BR` que o app sempre manda faz o TMDB devolver só vídeos em português, e quase nenhum filme teria trailer.
  - **Nenhuma mudança na Edge Function.**
- Trailers: o TMDB devolve vídeos do YouTube (`site: 'YouTube'`, `key`). O player usa `https://www.youtube-nocookie.com/embed/{key}?autoplay=1`.
  - O TMDB **não informa** se o dono do vídeo permite tocá-lo fora do YouTube. Alguns trailers vão mostrar "Vídeo indisponível". Por isso o player sempre tem o link **"Assistir no YouTube ↗"** (`https://www.youtube.com/watch?v={key}`, em nova aba). *(decisão de Claude: verificar antes exigiria mudar o intermediário)*
  - O autoplay com som pode ser bloqueado (principalmente no iPhone); aí a pessoa toca no play. Aceitável.
  - **Não** colocar `referrerpolicy="no-referrer"` no iframe: o YouTube recusa tocar sem referrer ("Erro 153").
- HTML/CSS/JS puro; testes `node --test tests/`; dados da API sempre via `textContent`.

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. "Em alta" vira `index.html`, e o catálogo vira `catalogo.html`** (**escolhida pelo autor**) | Duas telas separadas, cada arquivo com um papel | Mexe em todos os links para `index.html`; links antigos com filtros abrem a tela inicial |
| B. "Em alta" como bloco no topo do catálogo | Menos arquivos; nenhum link muda | Não é uma tela própria; o catálogo (maior arquivo) cresce |
| C. `index.html` redireciona para outra página | Nenhum arquivo renomeado | Pulo visível ao abrir o site; complica o "voltar" |

Trailer e elenco: só uma forma sensata (pedir `videos,credits` junto dos detalhes e usar um player por cima da página).

## Design

### Troca de endereço

- `index.html` atual → **`catalogo.html`** (o `js/lista.js` continua com o mesmo nome).
- Todas as referências ao catálogo passam para `catalogo.html`:
  - `irPara` em `lista.js`;
  - formulários de busca de todas as páginas (`action="catalogo.html"`);
  - "← Voltar" sem histórico em `detalhes.js` (`catalogo.html` / `catalogo.html?tipo=serie`);
  - comentários.
- O logo "CineStream" no cabeçalho continua levando para `index.html` (agora a tela inicial).
- **Cabeçalho de todas as páginas:** **Início** · **Catálogo** · **♥ Meus favoritos** · busca · e-mail + Sair. O link da página atual recebe `aria-current="page"`.
- Login e `destinoSeguro` não mudam: o padrão continua `index.html` (agora a tela inicial), e `catalogo.html?...` continua sendo um destino válido.

### Tela inicial `index.html` + `js/inicio.js`

```
┌──────────────────────────────────────────────────────────┐
│ CineStream  Início Catálogo ♥ Favoritos [buscar] email Sair │
├──────────────────────────────────────────────────────────┤
│  Em alta nos streamings                                  │
│  Os filmes mais populares agora entre os disponíveis     │
│  por assinatura no Brasil                                │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐            │
│  │1     │ │2     │ │3     │ │4     │ │5     │            │
│  │pôster│ │pôster│ │pôster│ │pôster│ │pôster│ (♥ no canto)│
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘            │
│  Título    ...                                           │
│  ★ 7.8  [N][P]                                           │
│  [▶ Trailer]                                             │
│            [ Ver catálogo completo → ]                   │
└──────────────────────────────────────────────────────────┘
```

- Começa com `await iniciarPagina()`, como as outras páginas (login obrigatório).
- Os 5 cartões aparecem assim que o `/discover/movie` responde, reaproveitando `criarCartao`, com coração e link para o filme. Cada um ganha:
  - o número da posição;
  - uma linha "Verificando..." que vira os logos dos serviços de assinatura (`flatrate`);
  - o botão **▶ Trailer**, que só aparece se o filme tiver trailer.
- Se a chamada de um filme falhar, o cartão continua na tela, sem logos e sem botão de trailer. Se o `/discover` falhar, aparece a mensagem de erro com "Tentar novamente", como no catálogo.
- Em telas estreitas, os 5 cartões passam a rolar na horizontal ou viram uma grade de 2 colunas (fica com quem construir).

### Player de trailer (`js/trailer.js`)

- `abrirTrailer(chaveYoutube, titulo)` cria uma janela por cima da página (`<dialog>`, com `showModal()`):
  - `<iframe>` do `youtube-nocookie` com `allow="autoplay; encrypted-media; picture-in-picture"` e `allowfullscreen`, proporção 16:9;
  - título "Trailer — {título}";
  - link **Assistir no YouTube ↗** (nova aba), caso o vídeo não toque ali;
  - botão **✕ Fechar**.
- **Fechar** (pelo botão, pela tecla Esc ou clicando fora do vídeo) **remove o iframe**, o que para o som, e devolve o foco para o botão que abriu.
- Função pura `escolherTrailer(videos)`, testada no Node:
  - considera só `site === 'YouTube'`;
  - prioridade:
    1. `Trailer` em português do **Brasil** (`iso_639_1 === 'pt'` e `iso_3166_1 === 'BR'`), preferindo `official`;
    1b. `Trailer` em qualquer outro português (`pt`), preferindo `official`;
    2. `Trailer` em inglês, preferindo `official`;
    3. qualquer `Trailer`;
    4. `Teaser` na mesma ordem;
  - sem nenhum → `null`.

### Detalhes: trailer, elenco e equipe (`js/detalhes.js`)

- `detalhesTitulo(tipo, id)` passa a pedir `append_to_response: 'watch/providers,videos,credits'` e `include_video_language: 'pt,en,null'`.
- **Botão ▶ Assistir trailer** ao lado do coração, só se `escolherTrailer(titulo.videos?.results)` não for `null`.
- **Elenco:**
  - os 10 primeiros de `credits.cast`, na ordem do TMDB;
  - cartão pequeno com foto (`w185`; sem foto, um círculo com as iniciais), nome e personagem;
  - fileira com rolagem horizontal;
  - sem elenco, a seção não aparece.
- **Equipe**, com a função pura `resumirEquipe(titulo)` testada no Node. Devolve uma lista de `{ rotulo, nomes }`, sem grupos vazios e sem nomes repetidos, nesta ordem:
  - **Criação** (só séries): `created_by[].name`;
  - **Direção:** `crew` com `job === 'Director'` (em séries costuma vir vazio, porque a direção é creditada por episódio; o grupo simplesmente não aparece);
  - **Roteiro:** `job` em `Screenplay`, `Writer`, `Story`, `Novel`;
  - **Produção:** `job === 'Producer'`; **em séries, também `Executive Producer`** (créditos de série raramente usam `Producer`); até 3 nomes; *(decisão de Claude)*
  - **Produtoras:** `production_companies`, com logo `w92` quando houver, ou o nome.
- Sem nenhum dado de equipe, a seção não aparece.

### Testes

No Node:
- `escolherTrailer`: prioridades, só YouTube, vazio, `undefined`;
- `resumirEquipe`: filme, série com criação, grupos vazios omitidos, nomes repetidos, limite de 3 produtores;
- parâmetros de `detalhesTitulo`, testando a montagem da URL com `append_to_response` e `include_video_language`.

O resto (player, tela inicial, troca de links) é conferido pelo autor no site.

### Decisões tomadas por Claude

- **Séries usam `credits`**, que traz o elenco da temporada mais recente, e não `aggregate_credits`, que junta todas as temporadas. É mais simples, e o formato é igual ao de filmes.
- **Um trailer por título**, escolhido pela prioridade acima.
- **10 atores no máximo e 3 produtores no máximo**, para a página não ficar enorme.
- **O player usa `youtube-nocookie`**, a versão do YouTube para sites que coleta menos dados. Ela não elimina todo rastreamento quando o vídeo toca.
- **Os cartões "Em alta" têm coração**, porque reaproveitam `criarCartao`.

## Deixado para quem for construir

- Visual da tela inicial, dos números de posição, do player e das fileiras de elenco, na paleta roxo→azul.
- Comportamento em telas estreitas.
- Divisão das tarefas, com as funções puras testadas primeiro e a troca de endereço numa tarefa própria.
