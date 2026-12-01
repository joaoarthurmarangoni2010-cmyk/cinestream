// Tudo que conversa com a API do TMDB fica neste arquivo.
// O site NÃO fala direto com o TMDB: ele chama o intermediário no Supabase
// (supabase/functions/tmdb), mandando o token do login. É o intermediário que
// conhece a chave do TMDB. Nada aqui mexe na página, por isso dá para testar no Node.

import { TIPOS, normalizar } from './tipos.js?v=202612010240';
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from './supabase-config.js?v=202612010240';
import { tokenDeAcesso, loginInvalido } from './conta.js?v=202612010240';

// Erro com um "codigo" para a página decidir qual mensagem mostrar.
export class ErroTMDB extends Error {
  constructor(codigo, mensagem = codigo, status = null) {
    super(mensagem);
    this.name = 'ErroTMDB';
    this.codigo = codigo; // 'sem-sessao' | 'rede' | 'api'
    this.status = status; // código HTTP, quando o TMDB respondeu com erro
  }
}

// Monta a URL do intermediário. O caminho do TMDB vai no parâmetro "caminho".
// Parâmetros vazios são ignorados, assim quem chama pode passar filtros
// opcionais sem se preocupar.
export function montarUrl(caminho, parametros, base = SUPABASE_URL) {
  const busca = new URLSearchParams({ caminho, language: 'pt-BR' });
  for (const [nome, valor] of Object.entries(parametros)) {
    if (valor === undefined || valor === null || valor === '') continue;
    busca.set(nome, valor);
  }
  return `${base}/functions/v1/tmdb?${busca}`;
}

// Sem login (ou login que o servidor não aceita mais): apaga o login guardado
// e vai para a tela de entrar.
function semSessao() {
  loginInvalido();
  return new ErroTMDB('sem-sessao');
}

// Faz a chamada e transforma qualquer problema num ErroTMDB.
export async function buscarTMDB(caminho, parametros = {}) {
  const token = await tokenDeAcesso();
  if (!token) throw semSessao();
  let resposta;
  try {
    resposta = await fetch(montarUrl(caminho, parametros), {
      headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_CHAVE_PUBLICA },
    });
  } catch {
    throw new ErroTMDB('rede');
  }
  if (resposta.status === 401) throw semSessao();
  if (!resposta.ok) throw new ErroTMDB('api', `TMDB respondeu ${resposta.status}`, resposta.status);
  return resposta.json();
}

// Todas as funções abaixo recebem o tipo ('filme' ou 'serie'). TIPOS[tipo].caminho
// diz como o TMDB chama cada um ("movie" ou "tv"), e normalizar() deixa os
// resultados de série com os mesmos nomes de campo dos de filme.

// Converte todos os resultados de uma página.
function normalizarPagina(dados, tipo) {
  return { ...dados, results: dados.results.map((item) => normalizar(item, tipo)) };
}

// Lista com filtros (endpoint "discover").
export async function listarTitulos(tipo, parametros, pagina = 1) {
  const dados = await buscarTMDB(`/discover/${TIPOS[tipo].caminho}`, { ...parametros, page: pagina });
  return normalizarPagina(dados, tipo);
}

// Busca por nome. Atenção: a busca do TMDB NÃO filtra por streaming.
export async function buscarTitulos(tipo, texto, pagina = 1) {
  const dados = await buscarTMDB(`/search/${TIPOS[tipo].caminho}`, { query: texto, page: pagina });
  return normalizarPagina(dados, tipo);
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
export async function listarProvedores(tipo) {
  const dados = await buscarTMDB(`/watch/providers/${TIPOS[tipo].caminho}`, { watch_region: 'BR' });
  return escolherProvedores(dados.results);
}

// Na mesma chamada dos detalhes vêm também: onde assistir, vídeos (trailer) e
// créditos (elenco e equipe). "include_video_language" é necessário porque o app
// pede tudo em pt-BR, e sem ele o TMDB devolveria só vídeos em português.
export const PARAMETROS_DETALHES = {
  append_to_response: 'watch/providers,videos,credits',
  include_video_language: 'pt,en,null',
};

export async function detalhesTitulo(tipo, id) {
  const dados = await buscarTMDB(`/${TIPOS[tipo].caminho}/${id}`, PARAMETROS_DETALHES);
  return normalizar(dados, tipo);
}

// Para a tela inicial: onde o título está e o trailer (sem os créditos, que ali não aparecem).
export const PARAMETROS_DESTAQUE = {
  append_to_response: 'watch/providers,videos',
  include_video_language: PARAMETROS_DETALHES.include_video_language,
};

export async function destaqueTitulo(tipo, id) {
  const dados = await buscarTMDB(`/${TIPOS[tipo].caminho}/${id}`, PARAMETROS_DESTAQUE);
  return normalizar(dados, tipo);
}

// Onde um título está disponível no Brasil agora (ou undefined se em lugar nenhum).
export async function provedoresTitulo(tipo, id) {
  const dados = await buscarTMDB(`/${TIPOS[tipo].caminho}/${id}/watch/providers`);
  return dados.results?.BR;
}

// Dados de uma pessoa (foto, biografia) e todas as participações dela.
// "idioma" troca o pt-BR padrão — usado quando a biografia não existe em português.
export function detalhesPessoa(id, idioma) {
  return buscarTMDB(`/person/${id}`, { append_to_response: 'combined_credits', language: idioma });
}

// Gêneros (de filme ou de série — são listas diferentes), em português.
export async function listarGeneros(tipo) {
  const dados = await buscarTMDB(`/genre/${TIPOS[tipo].caminho}/list`);
  return dados.genres;
}
