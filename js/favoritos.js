// Favoritos guardados no próprio navegador (localStorage).
// Toda função recebe o "armazenamento" como parâmetro (o padrão é o
// localStorage de verdade). Assim os testes no Node usam um de mentira.

export const CHAVE = 'cinestream:favoritos:v1'; // "v1": se o formato mudar, dá para migrar

// Um item só é aceito se tiver id inteiro e título.
function itemValido(item) {
  return item !== null && typeof item === 'object'
    && Number.isInteger(item.id) && typeof item.title === 'string';
}

// Lê o valor guardado. Nunca lança erro: dado quebrado vira lista vazia,
// mas avisamos com "corrompido: true" para a página poder contar ao usuário.
export function lerFavoritos(armazenamento = globalThis.localStorage) {
  const texto = armazenamento.getItem(CHAVE);
  if (texto === null) return { favoritos: [], corrompido: false };

  let lista;
  try {
    lista = JSON.parse(texto);
  } catch {
    lista = null;
  }
  if (!Array.isArray(lista)) {
    console.warn('Favoritos salvos ilegíveis; usando lista vazia.');
    return { favoritos: [], corrompido: true };
  }

  const favoritos = lista
    .filter(itemValido) // um item ruim não derruba os outros
    .sort((a, b) => String(b.adicionadoEm).localeCompare(String(a.adicionadoEm)));
  return { favoritos, corrompido: false };
}

export function ehFavorito(id, armazenamento = globalThis.localStorage) {
  return lerFavoritos(armazenamento).favoritos.some((f) => f.id === id);
}

// Adiciona o filme se ainda não for favorito, ou remove se já for.
// Devolve true se ele passou a ser favorito.
export function alternarFavorito(filme, agora, armazenamento = globalThis.localStorage) {
  const { favoritos, corrompido } = lerFavoritos(armazenamento);

  // Antes de gravar por cima de um valor ilegível, guardamos uma cópia dele.
  if (corrompido && armazenamento.getItem(CHAVE + ':backup') === null) {
    armazenamento.setItem(CHAVE + ':backup', armazenamento.getItem(CHAVE));
  }

  const jaEra = favoritos.some((f) => f.id === filme.id);
  const nova = jaEra
    ? favoritos.filter((f) => f.id !== filme.id)
    : [...favoritos, {
      tipo: 'filme',
      id: filme.id,
      title: filme.title,
      poster_path: filme.poster_path,
      vote_average: filme.vote_average,
      vote_count: filme.vote_count,
      adicionadoEm: agora,
    }];
  armazenamento.setItem(CHAVE, JSON.stringify(nova));
  return !jaEra;
}

// "Está em streaming?" — só a assinatura (flatrate) conta, como no resto do app.
export function situacaoStreaming(dadosBR) {
  const provedores = dadosBR?.flatrate ?? [];
  return { disponivel: provedores.length > 0, provedores };
}

// Roda fn(item) para todos os itens, mas no máximo "limite" ao mesmo tempo
// (para não disparar 100 chamadas à API de uma vez). Resultados na ordem original.
export async function emParalelo(itens, limite, fn) {
  const resultados = new Array(itens.length);
  let proximo = 0;
  async function trabalhador() {
    while (proximo < itens.length) {
      const i = proximo++;
      resultados[i] = await fn(itens[i]);
    }
  }
  const trabalhadores = Array.from({ length: Math.min(limite, itens.length) }, trabalhador);
  await Promise.all(trabalhadores);
  return resultados;
}
