// Lógica da página de detalhes (filme.html?id=123).
import { detalhesTitulo } from './api.js';
import { urlImagem, formatarNota, formatarDuracao, agruparProvedores } from './formatar.js';
import {
  criarRodape, mostrarMensagem, mensagemDeErro, erroDeChave, deveVoltarNoHistorico,
  criarBotaoFavorito, atualizarCoracoes,
} from './ui.js';

const alvo = document.getElementById('detalhes');
document.body.append(criarRodape());

// Atalho para criar um elemento com classe e texto.
function el(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// "← Voltar": volta no histórico (mantendo os filtros da lista).
// Se a pessoa não veio de uma página do CineStream (link direto, outro site),
// o link segue normalmente para a lista.
function criarVoltar() {
  const link = el('a', 'voltar', '← Voltar');
  link.href = 'index.html';
  link.addEventListener('click', (evento) => {
    if (deveVoltarNoHistorico(history.length, document.referrer, location.origin)) {
      evento.preventDefault();
      history.back();
    }
  });
  return link;
}

function criarOndeAssistir(dadosBR) {
  const secao = el('section', 'onde-assistir');
  secao.append(el('h2', '', 'Onde assistir'));
  const grupos = agruparProvedores(dadosBR);
  if (grupos.length === 0) {
    secao.append(el('p', 'aviso', 'Não disponível em streaming no Brasil no momento.'));
    return secao;
  }
  for (const grupo of grupos) {
    secao.append(el('h3', '', grupo.titulo));
    const lista = el('div', 'logos');
    for (const p of grupo.provedores) {
      const logoUrl = urlImagem(p.logo_path, 'w92');
      if (!logoUrl) { // sem logo: mostra o nome, nada de imagem quebrada
        lista.append(el('span', 'provedor-sem-logo', p.provider_name));
        continue;
      }
      const logo = document.createElement('img');
      logo.src = logoUrl;
      logo.alt = p.provider_name;
      logo.title = p.provider_name;
      lista.append(logo);
    }
    secao.append(lista);
  }
  return secao;
}

function mostrarFilme(filme) {
  document.title = `${filme.title} – CineStream`;

  // Imagem de fundo (backdrop). Sem ela, o CSS mostra só o gradiente.
  const topo = el('div', 'topo-filme');
  const fundo = urlImagem(filme.backdrop_path, 'w1280');
  if (fundo) topo.style.setProperty('--fundo-filme', `url("${encodeURI(fundo)}")`);

  const poster = urlImagem(filme.poster_path, 'w342');
  const capa = poster ? document.createElement('img') : el('div', 'sem-poster', 'Sem imagem');
  if (poster) {
    capa.src = poster;
    capa.alt = `Pôster de ${filme.title}`;
  }
  capa.classList.add('poster');

  const info = el('div', 'info');
  const titulo = el('h1', '', filme.title);
  const ano = filme.release_date ? filme.release_date.slice(0, 4) : '';
  if (ano) titulo.append(el('span', 'ano', ` (${ano})`));

  const meta = el('p', 'meta', [
    formatarDuracao(filme.runtime),
    filme.genres.map((g) => g.name).join(', '),
  ].filter(Boolean).join(' · '));

  const nota = el('p', 'nota', `★ ${formatarNota(filme.vote_average, filme.vote_count)}`);
  const sinopse = el('p', 'sinopse', filme.overview || 'Sinopse não disponível.');
  const ondeAssistir = criarOndeAssistir(filme['watch/providers']?.results?.BR);

  // Título e coração lado a lado.
  const linhaTitulo = el('div', 'linha-titulo');
  linhaTitulo.append(titulo, criarBotaoFavorito(filme));

  info.append(linhaTitulo, meta, nota, el('h2', '', 'Sinopse'), sinopse, ondeAssistir);
  topo.append(capa, info);
  alvo.replaceChildren(criarVoltar(), topo);
}

async function carregarFilme() {
  const id = new URLSearchParams(location.search).get('id');
  if (!/^\d+$/.test(id ?? '')) {
    mostrarMensagem(alvo, 'Filme não encontrado.');
    return;
  }
  mostrarMensagem(alvo, 'Carregando...');
  try {
    mostrarFilme(await detalhesTitulo('filme', id));
  } catch (erro) {
    console.error(erro);
    if (erro.status === 404) {
      mostrarMensagem(alvo, 'Filme não encontrado.');
      return;
    }
    const botao = erroDeChave(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: carregarFilme };
    mostrarMensagem(alvo, mensagemDeErro(erro), botao);
  }
}

carregarFilme();

// Voltando a esta página pelo histórico, o coração pode estar desatualizado.
window.addEventListener('pageshow', () => atualizarCoracoes());
