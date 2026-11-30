# Favoritos — Design

Data: 2026-11-30 · Etapa 2 de 4 (antes: ajustes da revisão · depois: séries → contas/login + publicação)

## Intenção e o porquê

O autor quer **formar uma lista separada com seus filmes favoritos** no CineStream. Como filmes saem do streaming com o tempo, a lista deve **mostrar quando um favorito não está mais disponível em streaming**. O projeto continua sendo de estudo: código pequeno, legível e testado onde der.

## Objetivos

- Favoritar e desfavoritar um filme pelo cartão (lista e busca) e pela página do filme.
- Página "Meus favoritos" com os favoritos em grade, do mais recente para o mais antigo.
- Em cada favorito, mostrar **onde ele está agora** (logos dos serviços de assinatura) ou que **não está em streaming no momento**.
- Guardar no navegador num formato que dê para migrar para uma conta na etapa 4.

## Não-objetivos

- Sincronizar entre dispositivos ou navegadores (fica para a etapa 4, com o login).
- Várias listas, notas pessoais, reordenar à mão.
- Séries (etapa 3; o formato guardado já prevê um campo `tipo` para isso).

## Anti-objetivos

- Página de favoritos que demora para mostrar alguma coisa: os cartões aparecem na hora, e a disponibilidade chega depois.
- Perder os favoritos por causa de dado corrompido sem avisar: dado inválido é tratado como lista vazia, mas o app nunca quebra.
- Botão de favoritar que abre o filme sem querer.

## Restrições

- HTML/CSS/JS puro, sem dependências; testes com `node --test tests/`.
- `localStorage` é por navegador e por origem: `127.0.0.1:5500` e `localhost:5500` têm listas diferentes. Isso é aceitável até a etapa 4.
- A disponibilidade vem de `GET /movie/{id}/watch/providers` (dados da JustWatch, com crédito no rodapé, como hoje).

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. Consultar a disponibilidade de todos os favoritos sempre que a página abre** (**escolhida pelo autor**) | Sempre atualizado; código simples | Uma chamada por favorito a cada visita |
| B. Guardar a disponibilidade e reconsultar só se tiver mais de 24h | Menos chamadas | Mais complexo; pode ficar até 1 dia desatualizado |
| C. Mostrar a disponibilidade só na página do filme | Nenhum código novo | Não atende o pedido: não dá para ver na lista quem saiu |

## Design

### Dados guardados (`localStorage`)

- Chave: `cinestream:favoritos:v1` (o `v1` permite mudar o formato depois e migrar).
- Valor: JSON com uma lista de objetos:
  `{ tipo: 'filme', id, title, poster_path, vote_average, vote_count, adicionadoEm }`
  (`adicionadoEm` é um texto ISO de data e hora). Os nomes dos campos seguem os da API para reaproveitar `criarCartao`.
- **Dado corrompido** *(decisão de Claude)*:
  - Item com problema dentro de uma lista válida (sem `id` numérico ou sem `title`) → **só esse item é ignorado**, e os outros continuam.
  - Valor inteiro inválido (JSON quebrado ou algo que não é lista) → lido como lista vazia. **Antes da primeira gravação por cima**, o valor original é copiado para `cinestream:favoritos:v1:backup:<data ISO>` (uma cópia por ocorrência), para não se perder. `lerFavoritos` informa que houve problema (veja a interface abaixo), e `favoritos.html` mostra o aviso: "Seus favoritos salvos estavam com problema e não puderam ser lidos. Uma cópia será guardada antes de qualquer mudança."

### Módulo `js/favoritos.js` (sem DOM, testável)

Funções que recebem o armazenamento como parâmetro (padrão `globalThis.localStorage`) para poderem ser testadas no Node com um objeto falso:
- `lerFavoritos(armazenamento)` → `{ favoritos, corrompido: boolean }`, com `favoritos` ordenado por `adicionadoEm`, do mais novo para o mais velho.
- `ehFavorito(id, armazenamento)` → boolean.
- `alternarFavorito(filme, agora, armazenamento)` → `true` se o filme passou a ser favorito, `false` se foi removido. `agora` é uma data ISO vinda de fora, para o teste não depender do relógio.
- Função pura `situacaoStreaming(dadosBR)` → `{ disponivel: boolean, provedores: [...] }` usando **só `flatrate`** (assinatura), coerente com o resto do app. Aluguel e compra não contam como "em streaming".
- Função pura `emParalelo(itens, limite, fn)` → executa `fn` em no máximo `limite` itens ao mesmo tempo e devolve uma Promise com os resultados na ordem original. Usada com `limite = 5`.

### Botão de coração

- Fica em `js/ui.js`: `criarBotaoFavorito(filme)` → `<button>` com `aria-pressed`, texto ♡/♥ e `aria-label` "Adicionar aos favoritos" / "Remover dos favoritos".
- **No cartão:** fica no canto superior direito do pôster. O cartão passa a ser um contêiner com o link e o botão lado a lado; o botão **não fica dentro do `<a>`** (HTML inválido, e o clique abriria o filme).
- **Na página do filme:** fica ao lado do título.
- Ao voltar para uma página pelo botão voltar do navegador, os corações refletem o estado atual (evento `pageshow`).

### Página `favoritos.html` + `js/pagina-favoritos.js`

```
┌──────────────────────────────────────────────┐
│ CineStream     ♥ Meus favoritos  [buscar...] │
├──────────────────────────────────────────────┤
│ Meus favoritos (3)                           │
│ [pôster ♥] [pôster ♥] [pôster ♥]             │
│  Título     Título     Título                │
│  ★ 8.2      ★ 7.8      ★ 6.9                 │
│  [N][P]     Não está   Verificando...        │
│             em streaming                     │
└──────────────────────────────────────────────┘
```

- Mostra os cartões na hora, com os dados guardados, e o título "Meus favoritos (N)".
- Embaixo de cada cartão, uma linha de disponibilidade:
  - "Verificando..." enquanto a consulta não volta;
  - os logos `w45` dos serviços de assinatura no Brasil (com `alt`/`title` = nome; sem logo, mostra o nome), se `disponivel`;
  - **"Não está em streaming no momento"**, em tom apagado, se não estiver disponível;
  - "Não foi possível verificar" se a chamada falhar (os outros cartões continuam).
- Erro de chave (sem chave ou chave inválida): uma única mensagem no topo, igual à da lista, e as linhas ficam como "Não foi possível verificar".
- Desfavoritar nesta página **remove o cartão na hora** e atualiza o (N). Sem favoritos: "Você ainda não tem favoritos. Toque no ♡ de um filme para guardar aqui."
- Sem filtros, busca de favoritos ou paginação.
- **Ao voltar para esta página** pelo botão voltar (`pageshow`), a página é **reconstruída**: lê os favoritos de novo e consulta a disponibilidade outra vez. Respostas de uma montagem anterior são ignoradas, com um contador igual ao `requisicaoAtual` de `lista.js`. Assim, um filme desfavoritado na página dele não fica sobrando na lista. *(decisão de Claude)*

### Cabeçalho

As três páginas ganham o link "♥ Meus favoritos". Em `favoritos.html` e `filme.html`, o campo de busca leva para `index.html?busca=...`.

### Decisões tomadas por Claude

- Texto "Não está em streaming no momento", em vez de "não está mais", porque um filme favoritado pela busca pode nunca ter estado em streaming.
- Só a assinatura (`flatrate`) conta como "em streaming".
- Desfavoritar na página de favoritos remove o cartão imediatamente, sem pedir confirmação.
- Sem sincronizar entre abas abertas ao mesmo tempo.

## Deixado para quem for construir

- Detalhes visuais do coração (tamanho, animação) dentro da paleta roxo→azul.
- Como dividir `pagina-favoritos.js` em funções.
- Ordem das tarefas, desde que cada uma deixe algo funcionando e os módulos puros tenham testes.
