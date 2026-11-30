// Funções que só transformam dados em texto para a tela.
// Não mexem na página, por isso têm testes no Node.

// URL de uma imagem do TMDB. Sem caminho (filme sem pôster) devolve null,
// para quem chama decidir o que mostrar no lugar.
export function urlImagem(caminho, tamanho) {
  if (!caminho) return null;
  return `https://image.tmdb.org/t/p/${tamanho}${caminho}`;
}

// Minutos em texto: 135 → "2h 15min", 120 → "2h", 45 → "45min". Sem duração → "".
export function formatarDuracao(minutos) {
  if (!minutos) return '';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto}min`;
  if (resto === 0) return `${horas}h`;
  return `${horas}h ${resto}min`;
}

// Temporadas e episódios de uma série: "2 temporadas · 18 episódios",
// "1 temporada · 1 episódio". O que não houver (ou for 0) fica de fora.
export function formatarTemporadas(temporadas, episodios) {
  const partes = [];
  if (temporadas) partes.push(`${temporadas} ${temporadas === 1 ? 'temporada' : 'temporadas'}`);
  if (episodios) partes.push(`${episodios} ${episodios === 1 ? 'episódio' : 'episódios'}`);
  return partes.join(' · ');
}

// Situação da série, traduzida. Valores que não conhecemos não aparecem.
const SITUACOES = {
  'Returning Series': 'Em andamento',
  Ended: 'Finalizada',
  Canceled: 'Cancelada',
  'In Production': 'Em produção',
};
export function situacaoSerie(status) {
  return SITUACOES[status] ?? '';
}

// Organiza o "onde assistir" do Brasil em grupos, na ordem em que aparecem
// na tela. Grupos sem nenhum serviço ficam de fora.
const GRUPOS = [['flatrate', 'Assinatura'], ['rent', 'Alugar'], ['buy', 'Comprar']];
export function agruparProvedores(dadosBR) {
  if (!dadosBR) return [];
  return GRUPOS
    .map(([chave, titulo]) => ({ titulo, provedores: dadosBR[chave] ?? [] }))
    .filter((grupo) => grupo.provedores.length > 0);
}

// O TMDB às vezes repete um filme em páginas diferentes. Esta função
// devolve só os filmes ainda não mostrados e anota os novos em "idsJaMostrados".
export function semRepetidos(filmes, idsJaMostrados) {
  const novos = [];
  for (const filme of filmes) {
    if (idsJaMostrados.has(filme.id)) continue;
    idsJaMostrados.add(filme.id);
    novos.push(filme);
  }
  return novos;
}

// Nota com uma casa decimal ("7.8"). Sem nota, ou sem votos, mostra "–".
export function formatarNota(nota, votos = 1) {
  if (nota === undefined || nota === null || votos === 0) return '–';
  return nota.toFixed(1);
}
