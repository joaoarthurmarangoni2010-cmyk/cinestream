// Tudo que conversa com a API do TMDB fica neste arquivo.
// Nada aqui mexe na página (document/window), por isso dá para testar no Node.

const BASE = 'https://api.themoviedb.org/3';
const CHAVE_MODELO = 'COLE_SUA_CHAVE_AQUI';

// Erro com um "codigo" para a página decidir qual mensagem mostrar.
export class ErroTMDB extends Error {
  constructor(codigo, mensagem = codigo, status = null) {
    super(mensagem);
    this.name = 'ErroTMDB';
    this.codigo = codigo; // 'sem-chave' | 'chave-invalida' | 'rede' | 'api'
    this.status = status; // código HTTP, quando o TMDB respondeu com erro
  }
}

// Monta a URL completa de uma chamada. Parâmetros vazios são ignorados,
// assim quem chama pode passar filtros opcionais sem se preocupar.
export function montarUrl(caminho, parametros, apiKey) {
  const busca = new URLSearchParams({ api_key: apiKey, language: 'pt-BR' });
  for (const [nome, valor] of Object.entries(parametros)) {
    if (valor === undefined || valor === null || valor === '') continue;
    busca.set(nome, valor);
  }
  return `${BASE}${caminho}?${busca}`;
}

let chaveEmCache = null;

// Carrega a chave de js/config.js. Usamos import() dinâmico (e não um import
// no topo do arquivo) porque, se o arquivo não existir, um import normal
// quebraria a página inteira — assim conseguimos mostrar uma mensagem útil.
export async function carregarChave(importar = () => import('./config.js')) {
  if (chaveEmCache) return chaveEmCache;
  let modulo;
  try {
    modulo = await importar();
  } catch {
    throw new ErroTMDB('sem-chave');
  }
  const chave = modulo.API_KEY;
  if (!chave || chave === CHAVE_MODELO) throw new ErroTMDB('sem-chave');
  chaveEmCache = chave; // só guardamos chaves que parecem válidas
  return chave;
}

// Faz a chamada e transforma qualquer problema num ErroTMDB.
export async function buscarTMDB(caminho, parametros = {}) {
  const url = montarUrl(caminho, parametros, await carregarChave());
  let resposta;
  try {
    resposta = await fetch(url);
  } catch {
    throw new ErroTMDB('rede');
  }
  if (resposta.status === 401) throw new ErroTMDB('chave-invalida');
  if (!resposta.ok) throw new ErroTMDB('api', `TMDB respondeu ${resposta.status}`, resposta.status);
  return resposta.json();
}

// Lista de filmes com filtros (endpoint "discover").
export function listarFilmes(parametros, pagina = 1) {
  return buscarTMDB('/discover/movie', { ...parametros, page: pagina });
}

// Busca por nome. Atenção: a busca do TMDB NÃO filtra por streaming.
export function buscarFilmes(texto, pagina = 1) {
  return buscarTMDB('/search/movie', { query: texto, page: pagina });
}

// Serviços que aparecem na lista do TMDB mas não são streaming por assinatura:
// lojas de aluguel/compra (Apple TV Store, Amazon Video) e o JustWatch TV (grátis).
// Como a lista de filmes só mostra assinatura, marcar um deles não traria nada.
const FORA_DO_FILTRO = [2, 10, 2791];

// Escolhe os 10 serviços mais relevantes NO BRASIL. Usamos display_priorities.BR
// (prioridade no país) e não display_priority (prioridade no mundo todo).
export function escolherProvedores(provedores) {
  const prioridadeBR = (p) => p.display_priorities?.BR ?? Infinity;
  return provedores
    .filter((p) => !FORA_DO_FILTRO.includes(p.provider_id))
    .sort((a, b) => prioridadeBR(a) - prioridadeBR(b))
    .slice(0, 10);
}

// Serviços de streaming no Brasil, os mais relevantes primeiro (máximo 10).
export async function listarProvedores() {
  const dados = await buscarTMDB('/watch/providers/movie', { watch_region: 'BR' });
  return escolherProvedores(dados.results);
}

// Tudo sobre um filme, já com o "onde assistir" na mesma chamada.
export function detalhesFilme(id) {
  return buscarTMDB(`/movie/${id}`, { append_to_response: 'watch/providers' });
}

// Onde um filme está disponível no Brasil agora (ou undefined se em lugar nenhum).
export async function provedoresFilme(id) {
  const dados = await buscarTMDB(`/movie/${id}/watch/providers`);
  return dados.results?.BR;
}

// Gêneros de filme, com nomes em português.
export async function listarGeneros() {
  const dados = await buscarTMDB('/genre/movie/list');
  return dados.genres;
}
