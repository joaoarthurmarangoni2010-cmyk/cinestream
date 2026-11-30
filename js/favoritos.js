// Favoritos guardados no próprio navegador (localStorage).
// Toda função recebe o "armazenamento" como parâmetro (o padrão é o
// localStorage de verdade). Assim os testes no Node usam um de mentira.

import { tipoValido } from './tipos.js';

export const CHAVE = 'cinestream:favoritos:v1'; // "v1": se o formato mudar, dá para migrar

// O localStorage do navegador, ou null se ele estiver bloqueado (ex.: "bloquear
// todos os cookies"). Nesse caso alguns navegadores lançam erro só de acessar,
// então a tentativa fica dentro de um try. Sem armazenamento, os favoritos ficam
// desligados — mas o resto do app continua funcionando.
function armazenamentoPadrao() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Dá para usar favoritos neste navegador?
export function favoritosDisponiveis(armazenamento = armazenamentoPadrao()) {
  return armazenamento !== null;
}

// Um item só é aceito se tiver id inteiro e título.
function itemValido(item) {
  return item !== null && typeof item === 'object'
    && Number.isInteger(item.id) && typeof item.title === 'string';
}

// Lê o valor guardado. Nunca lança erro: dado quebrado vira lista vazia,
// mas avisamos com "corrompido: true" para a página poder contar ao usuário.
export function lerFavoritos(armazenamento = armazenamentoPadrao()) {
  if (!armazenamento) return { favoritos: [], corrompido: false };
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
    .map((item) => ({ ...item, tipo: tipoValido(item.tipo) })) // itens antigos: filme
    .sort((a, b) => String(b.adicionadoEm).localeCompare(String(a.adicionadoEm)));
  return { favoritos, corrompido: false };
}

// Um favorito é identificado por TIPO + id: o TMDB usa os mesmos números
// para filmes e séries (o filme 1396 e a série 1396 são coisas diferentes).
function mesmo(a, tipo, id) {
  return a.tipo === tipo && a.id === id;
}

export function ehFavorito(tipo, id, armazenamento = armazenamentoPadrao()) {
  return lerFavoritos(armazenamento).favoritos.some((f) => mesmo(f, tipoValido(tipo), id));
}

// Adiciona o filme/série se ainda não for favorito, ou remove se já for.
// Devolve true se ele passou a ser favorito.
export function alternarFavorito(item, agora, armazenamento = armazenamentoPadrao()) {
  const { favoritos, corrompido } = lerFavoritos(armazenamento);

  // Antes de gravar por cima de um valor ilegível, guardamos uma cópia dele
  // com a data no nome — assim uma segunda cópia nunca apaga a primeira.
  if (corrompido) {
    armazenamento.setItem(`${CHAVE}:backup:${agora}`, armazenamento.getItem(CHAVE));
  }

  const tipo = tipoValido(item.tipo);
  const jaEra = favoritos.some((f) => mesmo(f, tipo, item.id));
  const nova = jaEra
    ? favoritos.filter((f) => !mesmo(f, tipo, item.id))
    : [...favoritos, {
      tipo,
      id: item.id,
      title: item.title,
      poster_path: item.poster_path,
      vote_average: item.vote_average,
      vote_count: item.vote_count,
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
