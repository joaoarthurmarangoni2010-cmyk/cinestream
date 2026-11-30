# Séries de TV — Design

Data: 2026-11-30 · Etapa 3 de 4 (antes: ajustes e favoritos · depois: contas/login + publicação)

## Intenção e o porquê

O autor quer que o CineStream mostre **séries** além de filmes, **separadas por um filtro** em que se escolhe Filmes ou Séries. Projeto de estudo: a ideia central desta etapa é **reaproveitar o código** em vez de duplicar.

## Objetivos

- Filtro "Filmes | Séries" no topo da coluna de filtros, guardado na URL.
- Com Séries escolhido, a lista, os serviços, os gêneros, a ordenação e a busca funcionam como já funcionam para filmes.
- Página de detalhes da série com temporadas, episódios, ano de estreia, situação e "Onde assistir".
- Séries podem ser favoritadas. "Meus favoritos" mostra filmes e séries juntos, com uma etiqueta "Série".

## Não-objetivos

- Detalhe por temporada ou episódio, ou uma lista de episódios.
- Busca nos dois tipos ao mesmo tempo (decidido pelo autor: a busca segue o filtro).
- Filtro de tipo na página de favoritos.

## Anti-objetivos

- Quebrar o que já funciona com filmes: links `filme.html?id=`, favoritos já salvos e URLs antigas sem `tipo`.
- Código duplicado para séries (duas cópias de lista, cartão ou API).
- Confundir um filme e uma série com o mesmo número de id (os ids do TMDB se repetem entre filmes e séries).

## Restrições

- HTML/CSS/JS puro; testes `node --test tests/` (Node fora do PATH do bash: `"/c/Program Files/nodejs/node.exe"`).
- Endpoints do TMDB para séries: `/discover/tv`, `/search/tv`, `/tv/{id}` (com `append_to_response=watch/providers`), `/tv/{id}/watch/providers`, `/watch/providers/tv`, `/genre/tv/list`. Os filtros de streaming (`watch_region`, `with_watch_providers`, `with_watch_monetization_types`) funcionam igual aos de filmes.
- Campos diferentes: séries usam `name` (e não `title`) e `first_air_date` (e não `release_date`).

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. O tipo vira um parâmetro e o código é reaproveitado** (**escolhida pelo autor**) | Pouco código novo; as correções já feitas valem para séries; filtro de verdade | Mexe em arquivos que funcionam (os testes protegem) |
| B. Cópia separada para séries | Não encosta no código de filmes | Tudo duplicado; o filtro vira um link entre páginas |

## Design

### Módulo novo `js/tipos.js` (puro, testado)

Concentra **tudo o que muda entre filme e série**, para o resto do código só perguntar "qual tipo?":

```
TIPOS = {
  filme: { caminho: 'movie', pagina: 'filme.html', rotulo: 'Filme', plural: 'filmes', campoData: 'primary_release_date' },
  serie: { caminho: 'tv',    pagina: 'serie.html', rotulo: 'Série', plural: 'séries', campoData: 'first_air_date' },
}
```

- `normalizar(item, tipo)` → cópia do item com `tipo`, `title` (vindo de `title` ou `name`) e `release_date` (vindo de `release_date` ou `first_air_date`). **Todo** resultado da API passa por aqui antes de chegar a cartões, favoritos ou detalhes.
- `linkDetalhes(item)` → `filme.html?id=…` ou `serie.html?id=…`, conforme `item.tipo`.

### Estado e URL (`js/estado.js`)

- `Estado` ganha `tipo: 'filme' | 'serie'`, com padrão `'filme'`.
- Na URL: `tipo=serie`. O padrão (`filme`) não aparece, então as URLs antigas continuam válidas. Um valor inválido vira `filme`.
- `parametrosDiscover(estado, hoje)` usa o `campoData` do tipo em "Mais recentes" (`first_air_date.desc` / `first_air_date.lte` para séries). O resto é igual.

### API (`js/api.js`)

As funções passam a receber o tipo e devolver itens normalizados:
- `listarTitulos(tipo, parametros, pagina)`
- `buscarTitulos(tipo, texto, pagina)`
- `detalhesTitulo(tipo, id)`
- `provedoresTitulo(tipo, id)`
- `listarProvedores(tipo)`
- `listarGeneros(tipo)`

Os nomes antigos (`listarFilmes` etc.) deixam de existir, e quem chamava passa a usar os novos. *(decisão de Claude: dois nomes para a mesma coisa confundem quem está aprendendo)*

### Lista (`index.html` + `js/lista.js`)

- Dois botões no topo da coluna de filtros, com `aria-pressed`: **Filmes | Séries**.
- Ao trocar o tipo:
  - o gênero volta para "Todos" (os gêneros são outros);
  - a ordenação continua;
  - os serviços marcados continuam, se existirem na lista do novo tipo (`manterServicos`);
  - a busca é limpa;
  - a lista de serviços e a de gêneros são recarregadas para o tipo (com cache em memória por tipo, para não pedir de novo).
- Trocar o tipo cria uma entrada no histórico (`pushState`), para o voltar retornar ao tipo anterior. Os outros filtros continuam com `replaceState`, como hoje.
- Textos que dependem do tipo:
  - vazio: "Nenhum filme encontrado com esses filtros." / "Nenhuma série encontrada com esses filtros.";
  - busca vazia: "Nenhum filme encontrado para essa busca." / "Nenhuma série encontrada para essa busca.";
  - campo de busca: "Buscar filme..." / "Buscar série...".
- **A busca segue o tipo** (decidido pelo autor): `buscarTitulos(estado.tipo, ...)`. O aviso sobre resultados fora do streaming continua.

### Detalhes

- `filme.html` continua igual para quem usa. `serie.html` é nova. As duas usam um módulo compartilhado (`js/detalhes.js`) que recebe o tipo. As páginas só dizem qual tipo são.
- **Série:**
  - título e ano de estreia;
  - linha de informações: "N temporadas · M episódios · gêneros" (no singular quando for 1);
  - situação, conforme `status`: Returning Series → "Em andamento", Ended → "Finalizada", Canceled → "Cancelada", In Production → "Em produção"; outros valores não aparecem;
  - nota, sinopse, "Onde assistir" e coração, como no filme.
- **Filme:** igual a hoje (duração no lugar das temporadas).
- A mensagem de id inválido ou 404 segue o tipo: "Filme não encontrado." / "Série não encontrada."

### Favoritos

- O item salvo usa o `tipo` real (`'filme'` ou `'serie'`). Os itens antigos já têm `tipo: 'filme'`.
- **Um favorito é identificado por tipo + id**: `ehFavorito(tipo, id)`. Alternar compara os dois. Isso evita que um filme e uma série com o mesmo id virem o mesmo favorito.
- Item salvo sem `tipo`, ou com tipo desconhecido → tratado como `'filme'`.
- Em "Meus favoritos", o cartão de série ganha uma etiqueta "Série" sobre o pôster. A disponibilidade usa `provedoresTitulo(tipo, id)`. O link do cartão vai para a página certa.
- O `data-favorito-id` do coração passa a incluir o tipo (por exemplo, `serie:1396`).

### Busca no cabeçalho das outras páginas *(decisão de Claude)*

- `serie.html`: o formulário de busca tem `<input type="hidden" name="tipo" value="serie">` e o placeholder "Buscar série...". Como o HTML é fixo, não precisa de JavaScript. A busca leva para `index.html?tipo=serie&busca=...`.
- `filme.html` e `favoritos.html`: continuam como estão (buscam filmes).

### Decisões tomadas por Claude
- Os botões Filmes | Séries continuam clicáveis durante uma busca, e trocar o tipo limpa a busca.
- Um gênero na URL que não existe no tipo atual (ex.: `?tipo=serie&genero=28`) sai da URL ao montar os filtros, como já acontece com os serviços.
- O coração de filme também inclui o tipo (`filme:550`).
- Textos de séries para o aviso de busca: "Resultados da busca incluem títulos fora do streaming — veja 'Onde assistir' na página de cada um." Na página de favoritos, o texto de vazio passa a dizer "Toque no ♡ de um filme ou série para guardar aqui."

- URL com `tipo=serie` (no singular, como o valor interno). O esboço da conversa mostrava `tipo=series`.
- Os nomes antigos das funções da API foram trocados, em vez de mantidos como apelido.
- Trocar o tipo cria uma entrada no histórico.
- A etiqueta "Série" só aparece em "Meus favoritos". Na lista, tudo é do mesmo tipo.

## Deixado para quem for construir

- O visual dos botões Filmes | Séries e da etiqueta, dentro da paleta.
- Como dividir `js/detalhes.js` em funções.
- Ordem das tarefas, com os módulos puros testados primeiro e os 41 testes atuais continuando a passar (adaptados onde as assinaturas mudarem).
