// Tudo o que muda entre FILME e SÉRIE fica aqui. O resto do app só pergunta
// "qual é o tipo?" e consulta esta tabela — assim o mesmo código serve aos dois.
// Nada aqui mexe na página, por isso tem testes no Node.

export const TIPOS = {
  filme: {
    caminho: 'movie',                 // como o TMDB chama: /discover/movie, /movie/123...
    pagina: 'filme.html',             // página de detalhes no CineStream
    rotulo: 'Filme',
    campoData: 'primary_release_date', // campo de data usado em "Mais recentes"
  },
  serie: {
    caminho: 'tv',
    pagina: 'serie.html',
    rotulo: 'Série',
    campoData: 'first_air_date',
  },
};

// Qualquer coisa que não seja 'serie' vira 'filme' (URL antiga, valor estranho...).
export function tipoValido(texto) {
  return texto === 'serie' ? 'serie' : 'filme';
}

// O TMDB usa nomes de campo diferentes para séries: "name" em vez de "title"
// e "first_air_date" em vez de "release_date". Esta função copia para os nomes
// de filme, e assim cartões, favoritos e detalhes funcionam igual para os dois.
export function normalizar(item, tipo) {
  const normal = { ...item, tipo };
  if (normal.title === undefined && item.name !== undefined) normal.title = item.name;
  if (normal.release_date === undefined && item.first_air_date !== undefined) {
    normal.release_date = item.first_air_date;
  }
  return normal;
}

// Endereço da página de detalhes do item (filme.html ou serie.html).
export function linkDetalhes(item) {
  return `${TIPOS[tipoValido(item.tipo)].pagina}?id=${item.id}`;
}
