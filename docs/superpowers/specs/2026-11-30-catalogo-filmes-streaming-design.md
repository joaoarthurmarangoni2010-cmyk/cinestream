# Catálogo de Filmes em Streaming — Design

Data: 2026-11-30

## Intenção e o porquê

Um site que funciona como catálogo de filmes disponíveis **agora** em serviços de streaming, usando a API do TMDB como fonte de dados. O layout é inspirado no site do TMDB (página de listagem com filtros + página de detalhes).

**Por quê:** é um projeto de aprendizado para o curso de Claude Code. O sucesso é medido por (1) o app funcionar de ponta a ponta e (2) o autor conseguir entender cada parte do código. Simplicidade e legibilidade vêm antes de recursos.

## Objetivos

- Listar filmes disponíveis em streaming por assinatura no Brasil.
- Filtrar por serviço de streaming, gênero e ordenação.
- Buscar filme por nome.
- Ver detalhes de um filme, incluindo "Onde assistir".
- Código pequeno, organizado e fácil de ler por um iniciante.

## Não-objetivos (ficam para etapas futuras)

- Séries de TV.
- Páginas de atores/pessoas.
- Login, favoritos, listas pessoais.
- Backend próprio, banco de dados, deploy.
- Suporte a outros países além do Brasil.

## Anti-objetivos (seria um fracasso mesmo funcionando)

- Código que o autor não consegue entender (frameworks, build tools, abstrações desnecessárias).
- Cópia da marca/visual exato do TMDB — o app tem nome e cores próprios.
- Omitir a atribuição exigida (TMDB e JustWatch).

## Restrições

- **Stack:** HTML, CSS e JavaScript puro (ES modules). Sem frameworks, sem npm, sem etapa de build. *(decidido pelo autor)*
- **Execução:** servidor local via extensão **Live Server** do VS Code (necessário para `import`/`export` funcionarem; abrir via `file://` não funciona).
- **API TMDB:** chave gratuita, uso não comercial. A chave fica exposta no navegador — aceitável para projeto de estudo.
- **Região:** `watch_region=BR`, `language=pt-BR`.
- **Dados de streaming vêm da JustWatch**: atribuição obrigatória. A API não fornece link direto para o filme no serviço, só o provedor e seu logo.
- **Limite do Discover:** no máximo 500 páginas (~10.000 resultados) por consulta — suficiente para navegação, não para "baixar tudo".

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. Duas páginas HTML (`index.html` + `filme.html?id=`)** — **escolhida** | Modelo da web "de verdade"; cada tela é um arquivo; botão voltar funciona naturalmente | Recarrega a página ao navegar; filtros precisam ser guardados na URL |
| B. Página única com roteador por hash (`#/filme/123`) | Navegação fluida; ensina o conceito por trás de frameworks | Exige construir um roteador antes de ver qualquer filme; mais complexo para iniciante |
| C. Tudo num único arquivo JS | Começo rápido | Fica ilegível conforme cresce — descartada |

**Escolha do autor: A**, por ser a mais simples de entender e mais próxima de como a web funciona.

## Design

### Estrutura de arquivos

```
index.html          página de listagem
filme.html          página de detalhes
css/style.css       estilos compartilhados
js/config.js        chave da API (NÃO versionado)
js/config.example.js  modelo do config, sem a chave
js/api.js           todas as chamadas ao TMDB
js/lista.js         lógica da página de listagem
js/filme.js         lógica da página de detalhes
.gitignore          ignora js/config.js
```

### Página de listagem (`index.html`)

```
┌──────────────────────────────────────────────┐
│  🎬 [nome do app]        [ buscar filme... ] │
├────────────┬─────────────────────────────────┤
│ Filtros    │ [pôster] [pôster] [pôster] ...  │
│ ☐ Netflix  │  Título   Título   Título       │
│ ☐ Prime    │  ★ 7.8    ★ 6.9    ★ 8.1        │
│ ☐ Disney+  │ [pôster] [pôster] [pôster] ...  │
│ Gênero ▾   │                                 │
│ Ordenar ▾  │      [ carregar mais ]          │
└────────────┴─────────────────────────────────┘
│  Rodapé: logo TMDB + "Dados de streaming: JustWatch" │
```

- **Dados:** `GET /discover/movie` com `watch_region=BR`, `with_watch_monetization_types=flatrate` (streaming por assinatura), `language=pt-BR`.
- **Filtro de serviços:** lista vinda de `GET /watch/providers/movie?watch_region=BR`. Exibir os principais provedores (os primeiros por `display_priority`, ~8–10). Vários marcados = filme em **qualquer** um deles (`with_watch_providers` com `|`). Nenhum marcado = todos os provedores de assinatura.
- **Gênero:** lista de `GET /genre/movie/list?language=pt-BR`; um gênero por vez (`with_genres`).
- **Ordenar:** Popularidade (padrão), Melhor avaliados, Mais recentes. Para "Melhor avaliados", usar `vote_count.gte=100` para evitar filmes com 1 voto no topo.
- **Cartão do filme:** pôster (`https://image.tmdb.org/t/p/w342{poster_path}`), título, nota (`vote_average` com 1 casa decimal). Placeholder se não houver pôster. Clique leva para `filme.html?id={id}`.
- **Paginação:** botão "Carregar mais" que busca a próxima página e adiciona ao grid.
- **Estado na URL:** filtros e ordenação são refletidos na query string (ex.: `?servicos=8|119&genero=28&ordem=popularidade`), para que voltar da página de detalhes restaure a lista com os mesmos filtros. Ao voltar, mostra a página 1 com esses filtros (não restaura páginas extras carregadas).

### Busca

- Campo no cabeçalho; dispara ao apertar Enter.
- Usa `GET /search/movie?query=...&language=pt-BR`.
- **Limitação da API:** a busca do TMDB não filtra por disponibilidade em streaming. Por isso, os resultados da busca mostram **todos os filmes encontrados**, com um aviso: "Resultados da busca incluem filmes fora do streaming — veja 'Onde assistir' na página do filme." Filtros laterais ficam desativados durante a busca. Limpar a busca volta à listagem filtrada.
- **Busca também fica na URL** (`?busca=matrix`), para que voltar da página de detalhes restaure os resultados. Ao carregar, `lista.js` olha a URL: se houver `busca`, entra em modo busca; senão, modo listagem com os filtros. Limpar a busca remove `busca` da URL e mantém os filtros. Por isso, o tratamento de URL criado na etapa de filtros já deve prever os dois modos.
  *(Decisão de Claude: perder a busca ao voltar seria a principal frustração no uso.)*
  *(Decisão proposta por Claude: verificar disponibilidade de cada resultado exigiria uma chamada extra por filme — complexo demais para a primeira versão.)*

### Página de detalhes (`filme.html?id=123`)

- Uma chamada: `GET /movie/{id}?language=pt-BR&append_to_response=watch/providers`.
- Mostra: imagem de fundo (`backdrop_path`), pôster, título, ano, duração (min → "2h 15min"), gêneros, nota, sinopse.
- **Onde assistir:** dados de `watch/providers.results.BR`. Mostrar logos das seções `flatrate` (Assinatura); também `rent` (Alugar) e `buy` (Comprar) se existirem, em grupos separados. Se não houver dados para BR: "Não disponível em streaming no Brasil no momento."
- Link "← Voltar" usa `history.back()`.

### Módulo `api.js`

- Uma função base `buscarTMDB(caminho, parametros)` que monta a URL, injeta a chave e `language`, faz `fetch`, verifica `response.ok` e devolve o JSON (ou lança erro).
- Funções específicas: `listarFilmes(filtros, pagina)`, `buscarFilmes(texto, pagina)`, `detalhesFilme(id)`, `listarProvedores()`, `listarGeneros()`.
- Autenticação: usar a **API Key (v3)** como parâmetro `api_key` — mais simples de entender que o token Bearer.

### Estados e erros

- **Carregando:** texto/spinner simples enquanto a requisição está em andamento.
- **Vazio:** "Nenhum filme encontrado com esses filtros."
- **Erro de rede/API:** mensagem amigável + botão "Tentar novamente".
- **Chave ausente/inválida (401):** mensagem explicando para configurar `js/config.js`. Como um `import` estático de arquivo inexistente quebra a página inteira, `config.js` deve ser carregado com `import()` dinâmico dentro de `try/catch`. *(decisão de Claude)*

### Decisões menores tomadas por Claude

- **Filtros aplicam na hora** em que mudam (sem botão "Aplicar").
- **"Mais recentes"** ordena por `primary_release_date.desc` com `primary_release_date.lte=<hoje>` (evita filmes futuros) e `vote_count.gte=10`.
- **Logo do TMDB:** usar um dos logos oficiais da página de branding do TMDB, salvo em `img/`.
- **Local:** o código fica na raiz de `c:\curso-claude-code`.

### Visual

- Nome e paleta próprios (o nome fica para o autor escolher; placeholder: "CineStream").
- **Paleta (decidida pelo autor):** fundo escuro com destaques em gradiente do **roxo ao azul** (ex.: cabeçalho, botões, nota, foco/hover). Tons exatos ficam para quem construir.
- Tema escuro, grid responsivo de pôsteres (CSS Grid com `auto-fill`), barra de filtros vira bloco acima do grid em telas estreitas.
- Sem bibliotecas de CSS.

### Atribuição

Rodapé em ambas as páginas: logo do TMDB + "Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB." + "Dados de streaming fornecidos por JustWatch."

## Deixado para quem for construir

- Nome final e cores do app.
- Detalhes visuais (tamanhos, espaçamentos, animações).
- Quais provedores exatamente aparecem no filtro (seguir `display_priority`).
- Ordem das etapas de implementação — mas o plano deve ser **incremental e didático**: cada etapa deixa algo visível funcionando (ex.: 1) mostrar 20 filmes; 2) cartões estilizados; 3) filtros; 4) paginação; 5) detalhes; 6) busca).
- Testes: sem framework de testes (não há npm). Verificação manual no navegador em cada etapa é suficiente.
