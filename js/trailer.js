// Player de trailer: uma janela por cima da página (<dialog>) com o vídeo do YouTube.
//
// Ao fechar (botão ✕, tecla Esc ou clique fora do vídeo), o iframe é REMOVIDO:
// é isso que faz o som parar. Depois o foco volta para o botão que abriu.

let janela = null;      // o <dialog>, criado na primeira vez e reaproveitado
let botaoQueAbriu = null;

function criarJanela() {
  const dialogo = document.createElement('dialog');
  dialogo.className = 'player-trailer';

  const topo = document.createElement('div');
  topo.className = 'player-topo';
  const titulo = document.createElement('h2');
  const fechar = document.createElement('button');
  fechar.type = 'button';
  fechar.className = 'player-fechar';
  fechar.textContent = '✕';
  fechar.setAttribute('aria-label', 'Fechar trailer');
  fechar.addEventListener('click', () => dialogo.close());
  topo.append(titulo, fechar);

  const video = document.createElement('div');
  video.className = 'player-video';

  // Plano B: alguns donos de vídeo não deixam tocar fora do YouTube.
  const noYoutube = document.createElement('a');
  noYoutube.className = 'player-youtube';
  noYoutube.target = '_blank';
  noYoutube.rel = 'noopener';
  noYoutube.textContent = 'Assistir no YouTube ↗';

  // Tudo fica dentro de uma "caixa". O <dialog> em si não tem espaçamento:
  // assim, um clique cujo alvo é o próprio <dialog> só pode ser no fundo escuro.
  const caixa = document.createElement('div');
  caixa.className = 'player-caixa';
  caixa.append(topo, video, noYoutube);
  dialogo.append(caixa);

  // Nome da janela para leitores de tela.
  titulo.id = 'titulo-player-trailer';
  dialogo.setAttribute('aria-labelledby', titulo.id);

  // Clique no fundo escuro (fora da caixa do player) fecha.
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });
  // "close" acontece com o ✕, com Esc e com o clique fora.
  dialogo.addEventListener('close', () => {
    video.replaceChildren(); // tira o iframe: o vídeo para
    botaoQueAbriu?.focus();
  });

  document.body.append(dialogo);
  return dialogo;
}

export function abrirTrailer(chave, titulo, botaoOrigem) {
  janela ??= criarJanela();
  botaoQueAbriu = botaoOrigem ?? null;

  janela.querySelector('h2').textContent = `Trailer — ${titulo}`;
  janela.querySelector('.player-youtube').href = `https://www.youtube.com/watch?v=${encodeURIComponent(chave)}`;

  const iframe = document.createElement('iframe');
  iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(chave)}?autoplay=1`;
  iframe.title = `Trailer de ${titulo}`;
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
  iframe.allowFullscreen = true;
  // Atenção: NÃO usar referrerpolicy="no-referrer" — o YouTube não toca sem referrer.
  janela.querySelector('.player-video').replaceChildren(iframe);

  if (!janela.open) janela.showModal();
}

// Botão "▶ Trailer" que abre o player.
export function criarBotaoTrailer(chave, titulo, texto) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-trailer';
  botao.textContent = texto;
  botao.addEventListener('click', () => abrirTrailer(chave, titulo, botao));
  return botao;
}
