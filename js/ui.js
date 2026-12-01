// Pedaços de página usados pelas duas telas.
// Sempre usamos textContent (e não innerHTML) com dados da API,
// para que um título com "<" ou ">" nunca vire HTML.
import { urlImagem, formatarNota } from './formatar.js?v=202612010234';
import {
  ehFavorito, alternarFavorito, carregarFavoritos, favoritosCarregados,
} from './favoritos-conta.js?v=202612010234';
import { linkDetalhes, tipoValido } from './tipos.js?v=202612010234';

// Cartão de filme ou série: um contêiner com o link (pôster, título, nota) e,
// AO LADO do link (nunca dentro), o botão de favorito. Se o botão ficasse
// dentro do <a>, clicar no coração abriria o filme.
export function criarCartao(filme, aoMudarFavorito) {
  const cartao = document.createElement('div');
  cartao.className = 'cartao';

  const link = document.createElement('a');
  link.className = 'cartao-link';
  link.href = linkDetalhes(filme); // filme.html ou serie.html

  const poster = urlImagem(filme.poster_path, 'w342');
  if (poster) {
    const img = document.createElement('img');
    img.src = poster;
    img.alt = `Pôster de ${filme.title}`;
    img.loading = 'lazy';
    link.append(img);
  } else {
    const vazio = document.createElement('div');
    vazio.className = 'sem-poster';
    vazio.textContent = 'Sem imagem';
    link.append(vazio);
  }

  const titulo = document.createElement('h3');
  titulo.textContent = filme.title;
  const nota = document.createElement('span');
  nota.className = 'nota';
  nota.textContent = `★ ${formatarNota(filme.vote_average, filme.vote_count)}`;
  link.append(titulo, nota);

  cartao.append(link, criarBotaoFavorito(filme, aoMudarFavorito));
  return cartao;
}

// Deixa o botão com a cara certa: ♥ se é favorito, ♡ se não é.
function pintarCoracao(botao, favorito) {
  botao.textContent = favorito ? '♥' : '♡';
  botao.setAttribute('aria-pressed', String(favorito));
  botao.setAttribute('aria-label', favorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
  botao.title = botao.getAttribute('aria-label');
}

// Botão de coração. "aoMudar(favorito)" é opcional: a página de favoritos
// usa para tirar o cartão da tela quando o filme é desfavoritado.
export function criarBotaoFavorito(filme, aoMudar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'coracao';
  const tipo = tipoValido(filme.tipo);
  botao.dataset.favoritoId = `${tipo}:${filme.id}`; // ex.: "serie:1396"
  pintarCoracao(botao, ehFavorito(tipo, filme.id));

  // Os favoritos da conta não carregaram (internet caiu): coração desligado.
  // Ele volta a funcionar se atualizarCoracoes() conseguir carregar depois.
  if (!favoritosCarregados()) {
    botao.disabled = true;
    botao.title = 'Não foi possível carregar seus favoritos';
  }

  botao.addEventListener('click', async () => {
    botao.disabled = true; // evita dois cliques enquanto o banco responde
    try {
      const favorito = await alternarFavorito({ ...filme, tipo });
      pintarCoracao(botao, favorito);
      if (aoMudar) aoMudar(favorito);
    } catch (erro) { // ex.: internet caiu
      console.error(erro);
      botao.title = 'Não foi possível salvar o favorito';
    } finally {
      botao.disabled = false;
    }
  });
  return botao;
}

// Relê os favoritos da conta e acerta todos os corações da página. Usado quando
// a pessoa volta para uma página pelo botão voltar (ela pode ter mudado algo).
export async function atualizarCoracoes(raiz = document) {
  try {
    await carregarFavoritos();
  } catch (erro) {
    console.error(erro);
    return; // mantém os corações como estavam
  }
  for (const botao of raiz.querySelectorAll('[data-favorito-id]')) {
    const [tipo, id] = botao.dataset.favoritoId.split(':');
    botao.disabled = false; // os favoritos carregaram: religa quem estava desligado
    pintarCoracao(botao, ehFavorito(tipo, Number(id)));
  }
}

// Troca o conteúdo de "alvo" por uma mensagem (e, se quiser, um botão).
export function mostrarMensagem(alvo, texto, botao) {
  const caixa = document.createElement('div');
  caixa.className = 'mensagem';
  const p = document.createElement('p');
  p.textContent = texto;
  caixa.append(p);
  if (botao) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = botao.texto;
    b.addEventListener('click', botao.aoClicar);
    caixa.append(b);
  }
  alvo.replaceChildren(caixa);
}

// Texto amigável para cada tipo de erro (veja ErroTMDB em api.js).
export function mensagemDeErro(erro) {
  switch (erro?.codigo) {
    case 'sem-sessao':
      return 'Sua sessão expirou. Entre de novo.';
    case 'rede':
      return 'Não foi possível conectar ao TMDB. Verifique sua internet.';
    default:
      return 'Algo deu errado ao falar com o TMDB.';
  }
}

// A página anterior era do próprio CineStream? (referrer = de onde o usuário veio)
// Usado pelo "← Voltar" para não mandar a pessoa para outro site.
export function veioDoApp(referrer, origem) {
  return referrer.startsWith(origem + '/');
}

// O "← Voltar" só usa history.back() se houver para onde voltar (aba nova
// aberta com Ctrl+clique não tem histórico) E se a página anterior for nossa.
export function deveVoltarNoHistorico(tamanhoHistorico, referrer, origem) {
  return tamanhoHistorico > 1 && veioDoApp(referrer, origem);
}

// Sessão expirada não se resolve clicando em "Tentar novamente"
// (a pessoa já está sendo levada para a tela de login).
export function erroDeSessao(erro) {
  return erro?.codigo === 'sem-sessao';
}

// Rodapé com os créditos exigidos pelo TMDB e pela JustWatch.
export function criarRodape() {
  const rodape = document.createElement('footer');
  rodape.className = 'rodape';

  const link = document.createElement('a');
  link.href = 'https://www.themoviedb.org/';
  link.target = '_blank';
  link.rel = 'noopener';
  const logo = document.createElement('img');
  logo.src = 'img/tmdb-logo.svg';
  logo.alt = 'TMDB';
  logo.className = 'logo-tmdb';
  link.append(logo);

  const aviso = document.createElement('p');
  aviso.textContent = 'Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB.';
  const justwatch = document.createElement('p');
  justwatch.textContent = 'Dados de streaming fornecidos por JustWatch.';

  rodape.append(link, aviso, justwatch);
  return rodape;
}
