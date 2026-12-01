// Página de detalhes de um filme OU de uma série. filme.html e serie.html
// usam este mesmo código, só dizendo qual tipo são: iniciarDetalhes('filme').
import { detalhesTitulo } from './api.js?v=202612010225';
import {
  urlImagem, formatarNota, formatarDuracao, agruparProvedores, formatarTemporadas, situacaoSerie,
} from './formatar.js?v=202612010225';
import {
  criarRodape, mostrarMensagem, mensagemDeErro, erroDeSessao, deveVoltarNoHistorico,
  criarBotaoFavorito, atualizarCoracoes,
} from './ui.js?v=202612010225';
import { iniciarPagina } from './pagina.js?v=202612010225';
import { escolherTrailer, resumirEquipe, elencoPrincipal, iniciais } from './creditos.js?v=202612010225';
import { criarBotaoTrailer } from './trailer.js?v=202612010225';

const NAO_ENCONTRADO = { filme: 'Filme não encontrado.', serie: 'Série não encontrada.' };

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
function criarVoltar(tipo) {
  const link = el('a', 'voltar', '← Voltar');
  link.href = tipo === 'serie' ? 'catalogo.html?tipo=serie' : 'catalogo.html'; // volta para o catálogo do mesmo tipo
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

// Elenco: fileira com foto (ou iniciais), nome e personagem. Sem elenco, nada.
function criarElenco(titulo) {
  const atores = elencoPrincipal(titulo);
  if (atores.length === 0) return null;
  const secao = el('section', 'secao-creditos');
  secao.append(el('h2', '', 'Elenco'));
  const fileira = el('div', 'elenco');
  for (const ator of atores) {
    const item = el('a', 'ator');
    item.href = `ator.html?id=${ator.id}`;
    const foto = urlImagem(ator.foto_path, 'w185');
    if (foto) {
      const img = document.createElement('img');
      img.src = foto;
      img.alt = '';
      img.loading = 'lazy';
      item.append(img);
    } else {
      item.append(el('span', 'sem-foto', iniciais(ator.nome)));
    }
    item.append(el('strong', '', ator.nome));
    if (ator.personagem) item.append(el('span', 'personagem', ator.personagem));
    fileira.append(item);
  }
  secao.append(fileira);
  return secao;
}

// Equipe: "Direção: Fulano, Beltrano" etc. Produtoras com logo quando houver.
function criarEquipe(titulo) {
  const grupos = resumirEquipe(titulo);
  if (grupos.length === 0) return null;
  const secao = el('section', 'secao-creditos');
  secao.append(el('h2', '', 'Equipe'));
  const lista = el('dl', 'equipe');
  for (const grupo of grupos) {
    lista.append(el('dt', '', grupo.rotulo));
    const dd = el('dd');
    if (grupo.logos) {
      for (const empresa of grupo.logos) {
        const logo = urlImagem(empresa.logo_path, 'w92');
        if (logo) {
          const img = document.createElement('img');
          img.src = logo;
          img.alt = empresa.nome;
          img.title = empresa.nome;
          img.className = 'logo-produtora';
          dd.append(img);
        } else {
          dd.append(el('span', 'produtora-sem-logo', empresa.nome));
        }
      }
    } else {
      dd.textContent = grupo.nomes.join(', ');
    }
    lista.append(dd);
  }
  secao.append(lista);
  return secao;
}

// A linha de informações é a única parte que muda entre filme e série:
// filme → "2h 15min · Ação, Drama"; série → "5 temporadas · 62 episódios · Drama".
function linhaDeInformacoes(titulo) {
  const generos = (titulo.genres ?? []).map((g) => g.name).join(', ');
  const primeiro = titulo.tipo === 'serie'
    ? formatarTemporadas(titulo.number_of_seasons, titulo.number_of_episodes)
    : formatarDuracao(titulo.runtime);
  return [primeiro, generos].filter(Boolean).join(' · ');
}

function mostrarTitulo(alvo, titulo) {
  document.title = `${titulo.title} – CineStream`;

  // Imagem de fundo (backdrop). Sem ela, o CSS mostra só o gradiente.
  const topo = el('div', 'topo-filme');
  const fundo = urlImagem(titulo.backdrop_path, 'w1280');
  if (fundo) topo.style.setProperty('--fundo-filme', `url("${encodeURI(fundo)}")`);

  const poster = urlImagem(titulo.poster_path, 'w342');
  const capa = poster ? document.createElement('img') : el('div', 'sem-poster', 'Sem imagem');
  if (poster) {
    capa.src = poster;
    capa.alt = `Pôster de ${titulo.title}`;
  }
  capa.classList.add('poster');

  const info = el('div', 'info');
  const h1 = el('h1', '', titulo.title);
  const ano = titulo.release_date ? titulo.release_date.slice(0, 4) : '';
  if (ano) h1.append(el('span', 'ano', ` (${ano})`));

  // Título, coração e (se houver) o botão do trailer lado a lado.
  const linhaTitulo = el('div', 'linha-titulo');
  linhaTitulo.append(h1, criarBotaoFavorito(titulo));
  const trailer = escolherTrailer(titulo.videos?.results);
  if (trailer) linhaTitulo.append(criarBotaoTrailer(trailer, titulo.title, '▶ Assistir trailer'));
  info.append(linhaTitulo, el('p', 'meta', linhaDeInformacoes(titulo)));

  // Só séries têm situação ("Em andamento", "Finalizada"...).
  const situacao = titulo.tipo === 'serie' ? situacaoSerie(titulo.status) : '';
  if (situacao) info.append(el('p', 'situacao', situacao));

  info.append(
    el('p', 'nota', `★ ${formatarNota(titulo.vote_average, titulo.vote_count)}`),
    el('h2', '', 'Sinopse'),
    el('p', 'sinopse', titulo.overview || 'Sinopse não disponível.'),
    criarOndeAssistir(titulo['watch/providers']?.results?.BR),
  );
  topo.append(capa, info);
  // Elenco e equipe ficam abaixo do bloco principal (só aparecem se tiverem dados).
  const creditos = [criarElenco(titulo), criarEquipe(titulo)].filter(Boolean);
  alvo.replaceChildren(criarVoltar(titulo.tipo), topo, ...creditos);
}

export async function iniciarDetalhes(tipo) {
  await iniciarPagina(); // sem login, vai para login.html e para aqui
  const alvo = document.getElementById('detalhes');
  document.body.append(criarRodape());

  async function carregar() {
    const id = new URLSearchParams(location.search).get('id');
    if (!/^\d+$/.test(id ?? '')) {
      mostrarMensagem(alvo, NAO_ENCONTRADO[tipo]);
      return;
    }
    mostrarMensagem(alvo, 'Carregando...');
    try {
      mostrarTitulo(alvo, await detalhesTitulo(tipo, id));
    } catch (erro) {
      console.error(erro);
      if (erro.status === 404) {
        mostrarMensagem(alvo, NAO_ENCONTRADO[tipo]);
        return;
      }
      const botao = erroDeSessao(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: carregar };
      mostrarMensagem(alvo, mensagemDeErro(erro), botao);
    }
  }

  carregar();
  // Voltando a esta página pelo histórico, o coração pode estar desatualizado.
  window.addEventListener('pageshow', () => atualizarCoracoes());
}
