// Regras da página do ator (testadas no Node: nada aqui mexe na página).

const GENEROS_FORA = [10767, 10763]; // Talk show e Jornal: não são "séries do ator"
const LIMITE_SERIES = 30;            // no máximo 30 séries conferidas por visita

// Participações como ele mesmo ("Self", "Himself - Guest", "Herself"...) não contam.
function eleMesmo(personagem) {
  return /\b(self|himself|herself|themselves)\b/i.test(personagem ?? '');
}

// Das participações do ator, quais séries vale conferir se estão em streaming:
// sem talk show/jornal, sem aparições como si mesmo, sem repetir (um ator pode
// ter vários papéis na mesma série), as mais populares primeiro.
export function seriesParaConferir(creditos) {
  const vistas = new Set();
  return (creditos?.cast ?? [])
    .filter((c) => c.media_type === 'tv')
    .filter((c) => !(c.genre_ids ?? []).some((g) => GENEROS_FORA.includes(g)))
    .filter((c) => !eleMesmo(c.character))
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .filter((c) => (vistas.has(c.id) ? false : vistas.add(c.id)))
    .slice(0, LIMITE_SERIES);
}

// Biografia curta: corta no fim de uma palavra e põe "…".
export function resumirBiografia(texto, limite) {
  const limpo = (texto ?? '').trim();
  if (limpo.length <= limite) return { resumo: limpo, cortada: false };
  const corte = limpo.slice(0, limite);
  const ultimoEspaco = corte.lastIndexOf(' ');
  const resumo = (ultimoEspaco > 0 ? corte.slice(0, ultimoEspaco) : corte).trimEnd() + '…';
  return { resumo, cortada: true };
}
