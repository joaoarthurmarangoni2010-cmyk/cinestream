# Top 5 de séries na tela inicial — Design curto

Data: 2026-11-30 · 3ª de 4 melhorias

**Intenção:** a tela "Em alta" mostra também as 5 séries mais populares nos streamings por assinatura no Brasil.
**Abordagem:** só uma sensata — a fileira de filmes vira uma função por tipo, chamada duas vezes.
**Design:** fileiras "Filmes" e "Séries" (mesmo formato: posição, pôster, nota, coração, logos, ▶ Trailer), carregando em paralelo e falhando de forma independente; `destaqueFilme(id)` vira `destaqueTitulo(tipo, id)`; botões "Ver todos os filmes →" (`catalogo.html`) e "Ver todas as séries →" (`catalogo.html?tipo=serie`). Subtítulo passa a falar de "filmes e séries".
