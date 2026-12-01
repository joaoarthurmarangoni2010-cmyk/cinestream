// O "estado" da página de lista: quais filtros estão escolhidos e se há busca.
// Ele fica guardado na URL (ex.: ?servicos=8|119&genero=28) para que voltar
// da página de um filme, ou recarregar a página, mantenha tudo como estava.
// Nada aqui mexe na página, por isso tem testes no Node.

import { TIPOS, tipoValido } from './tipos.js?v=202612010225';

const ORDENS = ['popularidade', 'avaliacao', 'recentes'];

export const ESTADO_PADRAO = { tipo: 'filme', servicos: [], genero: null, ordem: 'popularidade', busca: '' };

// Número inteiro positivo, ou null se o texto não for um.
function lerId(texto) {
  return /^\d+$/.test(texto ?? '') ? Number(texto) : null;
}

// Lê o estado a partir da parte "?..." da URL. Valores inválidos
// (URL editada à mão, por exemplo) são ignorados e viram o padrão.
export function lerEstado(query) {
  const params = new URLSearchParams(query);
  const servicos = (params.get('servicos') ?? '')
    .split('|')
    .map(lerId)
    .filter((id) => id !== null);
  const ordem = params.get('ordem');
  return {
    tipo: tipoValido(params.get('tipo')),
    servicos,
    genero: lerId(params.get('genero')),
    ordem: ORDENS.includes(ordem) ? ordem : ESTADO_PADRAO.ordem,
    busca: (params.get('busca') ?? '').trim(), // só espaços = sem busca
  };
}

// Tira da lista os serviços que não aparecem como checkbox na tela
// (URL antiga ou editada à mão). Sem isso, o filtro ficaria "invisível".
export function manterServicos(estado, idsValidos) {
  return { ...estado, servicos: estado.servicos.filter((id) => idsValidos.includes(id)) };
}

// Mesma ideia para o gênero: filmes e séries têm gêneros diferentes, então
// um gênero de filme numa URL de séries vira "Todos".
export function manterGenero(estado, idsValidos) {
  return idsValidos.includes(estado.genero) ? estado : { ...estado, genero: null };
}

// O contrário de lerEstado: transforma o estado no texto "?..." da URL.
// Campos com valor padrão ficam de fora, para a URL ficar curta.
export function estadoParaQuery(estado) {
  const params = new URLSearchParams();
  if (estado.tipo !== ESTADO_PADRAO.tipo) params.set('tipo', estado.tipo);
  if (estado.servicos.length) params.set('servicos', estado.servicos.join('|'));
  if (estado.genero !== null) params.set('genero', estado.genero);
  if (estado.ordem !== ESTADO_PADRAO.ordem) params.set('ordem', estado.ordem);
  if (estado.busca) params.set('busca', estado.busca);
  const texto = params.toString();
  return texto ? `?${texto}` : '';
}

// Data de hoje no fuso do computador, no formato AAAA-MM-DD ("agora" pode
// ser passado nos testes). Usada para não mostrar lançamentos futuros.
export function hojeISO(agora = new Date()) {
  const dois = (n) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

// Traduz o estado para os parâmetros do endpoint /discover do TMDB (filmes ou séries).
// "hoje" vem de fora (formato AAAA-MM-DD) para o teste não depender do relógio.
export function parametrosDiscover(estado, hoje) {
  const params = { watch_region: 'BR', with_watch_monetization_types: 'flatrate' };
  // "|" = filme em QUALQUER um dos serviços marcados.
  if (estado.servicos.length) params.with_watch_providers = estado.servicos.join('|');
  if (estado.genero !== null) params.with_genres = estado.genero;

  if (estado.ordem === 'avaliacao') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = 100; // evita filme com 1 voto nota 10 no topo
  } else if (estado.ordem === 'recentes') {
    const campoData = TIPOS[estado.tipo].campoData; // filmes e séries usam campos diferentes
    params.sort_by = `${campoData}.desc`;
    params[`${campoData}.lte`] = hoje; // nada de lançamentos futuros
    params['vote_count.gte'] = 10;
  } else {
    params.sort_by = 'popularity.desc';
  }
  return params;
}
