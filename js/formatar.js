// Funções que só transformam dados em texto para a tela.
// Não mexem na página, por isso têm testes no Node.

// URL de uma imagem do TMDB. Sem caminho (filme sem pôster) devolve null,
// para quem chama decidir o que mostrar no lugar.
export function urlImagem(caminho, tamanho) {
  if (!caminho) return null;
  return `https://image.tmdb.org/t/p/${tamanho}${caminho}`;
}

// Nota com uma casa decimal ("7.8"). Sem nota, ou sem votos, mostra "–".
export function formatarNota(nota, votos = 1) {
  if (nota === undefined || nota === null || votos === 0) return '–';
  return nota.toFixed(1);
}
