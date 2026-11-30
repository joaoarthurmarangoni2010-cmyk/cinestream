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

// Organiza o "onde assistir" do Brasil em grupos, na ordem em que aparecem
// na tela. Grupos sem nenhum serviço ficam de fora.
const GRUPOS = [['flatrate', 'Assinatura'], ['rent', 'Alugar'], ['buy', 'Comprar']];
export function agruparProvedores(dadosBR) {
  if (!dadosBR) return [];
  return GRUPOS
    .map(([chave, titulo]) => ({ titulo, provedores: dadosBR[chave] ?? [] }))
    .filter((grupo) => grupo.provedores.length > 0);
}

// Nota com uma casa decimal ("7.8"). Sem nota, ou sem votos, mostra "–".
export function formatarNota(nota, votos = 1) {
  if (nota === undefined || nota === null || votos === 0) return '–';
  return nota.toFixed(1);
}
