// Regras dos favoritos que não dependem do Supabase (testadas no Node).
// Quem lê e grava os favoritos da CONTA é favoritos-conta.js.
//
// Antes das contas, os favoritos ficavam no navegador (localStorage). As funções
// "Locais" abaixo só servem para levar esses favoritos antigos para a conta.

import { tipoValido } from './tipos.js?v=202612010225';

export const CHAVE = 'cinestream:favoritos:v1'; // onde os favoritos antigos ficavam

// O localStorage do navegador, ou null se ele estiver bloqueado (alguns
// navegadores lançam erro só de acessar, então a tentativa fica num try).
function armazenamentoPadrao() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Um item só é aceito se tiver id inteiro e título.
function itemValido(item) {
  return item !== null && typeof item === 'object'
    && Number.isInteger(item.id) && typeof item.title === 'string';
}

// Lê os favoritos antigos do navegador. Nunca lança erro: dado quebrado vira
// lista vazia (com "corrompido: true"), e um item ruim não derruba os outros.
export function lerFavoritosLocais(armazenamento = armazenamentoPadrao()) {
  if (!armazenamento) return { favoritos: [], corrompido: false };
  const texto = armazenamento.getItem(CHAVE);
  if (texto === null) return { favoritos: [], corrompido: false };

  let lista;
  try {
    lista = JSON.parse(texto);
  } catch {
    lista = null;
  }
  if (!Array.isArray(lista)) return { favoritos: [], corrompido: true };

  const favoritos = lista
    .filter(itemValido)
    .map((item) => ({ ...item, tipo: tipoValido(item.tipo) })) // itens bem antigos: filme
    .sort((a, b) => String(b.adicionadoEm).localeCompare(String(a.adicionadoEm)));
  return { favoritos, corrompido: false };
}

// Depois de importar para a conta, a chave antiga é RENOMEADA (não apagada),
// para os dados nunca se perderem.
export function marcarComoMigrado(armazenamento, agora) {
  armazenamento.setItem(`${CHAVE}:migrado:${agora}`, armazenamento.getItem(CHAVE));
  armazenamento.removeItem(CHAVE);
}

// Um favorito é identificado por TIPO + id: o TMDB usa os mesmos números
// para filmes e séries (o filme 1396 e a série 1396 são coisas diferentes).
export function chaveFavorito(tipo, id) {
  return `${tipoValido(tipo)}:${id}`;
}

// O banco recusou porque o login venceu ou não vale mais? (Códigos do Postgres/
// PostgREST: 42501 = sem permissão; PGRST301/PGRST303 = token inválido ou vencido.)
export function erroDeAutorizacao(erro) {
  return ['42501', 'PGRST301', 'PGRST303'].includes(erro?.code);
}

// O banco recusou porque esse favorito JÁ EXISTE (código 23505)? Acontece quando
// outra aba aberta favoritou o mesmo título antes: para quem clicou, é sucesso.
export function jaExistia(erro) {
  return erro?.code === '23505';
}

// Item do app → linha da tabela "favoritos" (user_id e data o banco preenche).
export function paraLinhaDoBanco(item) {
  return {
    tipo: tipoValido(item.tipo),
    tmdb_id: item.id,
    title: item.title,
    poster_path: item.poster_path,
    vote_average: item.vote_average,
    vote_count: item.vote_count,
  };
}

// Linha da tabela → item do app (mesmos nomes de campo que o resto usa).
export function daLinhaDoBanco(linha) {
  return {
    tipo: tipoValido(linha.tipo),
    id: linha.tmdb_id,
    title: linha.title,
    poster_path: linha.poster_path,
    vote_average: linha.vote_average,
    vote_count: linha.vote_count,
    adicionadoEm: linha.adicionado_em,
  };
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
