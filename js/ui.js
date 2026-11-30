// Pedaços de página usados pelas duas telas.
// Sempre usamos textContent (e não innerHTML) com dados da API,
// para que um título com "<" ou ">" nunca vire HTML.
import { urlImagem, formatarNota } from './formatar.js';

export function criarCartao(filme) {
  const cartao = document.createElement('a');
  cartao.className = 'cartao';
  cartao.href = `filme.html?id=${filme.id}`;

  const poster = urlImagem(filme.poster_path, 'w342');
  if (poster) {
    const img = document.createElement('img');
    img.src = poster;
    img.alt = `Pôster de ${filme.title}`;
    img.loading = 'lazy';
    cartao.append(img);
  } else {
    const vazio = document.createElement('div');
    vazio.className = 'sem-poster';
    vazio.textContent = 'Sem imagem';
    cartao.append(vazio);
  }

  const titulo = document.createElement('h3');
  titulo.textContent = filme.title;
  const nota = document.createElement('span');
  nota.className = 'nota';
  nota.textContent = `★ ${formatarNota(filme.vote_average, filme.vote_count)}`;

  cartao.append(titulo, nota);
  return cartao;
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
    case 'sem-chave':
    case 'chave-invalida':
      return 'Chave da API não configurada ou inválida. Copie js/config.example.js para js/config.js e cole sua chave do TMDB.';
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

// Erros de chave não se resolvem clicando em "Tentar novamente".
export function erroDeChave(erro) {
  return erro?.codigo === 'sem-chave' || erro?.codigo === 'chave-invalida';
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
