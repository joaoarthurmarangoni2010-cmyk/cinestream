// Tela inicial "Em alta" (index.html): os 5 filmes mais populares agora entre
// os disponíveis por assinatura no Brasil.
// 1) Busca a lista (a mesma do catálogo, ordenada por popularidade) e mostra os 5.
// 2) Depois, para cada um, busca onde assistir e o trailer, e completa o cartão.
import { listarTitulos, destaqueFilme } from './api.js';
import { ESTADO_PADRAO, parametrosDiscover, hojeISO } from './estado.js';
import { situacaoStreaming } from './favoritos.js';
import { urlImagem } from './formatar.js';
import { escolherTrailer } from './creditos.js';
import { criarBotaoTrailer } from './trailer.js';
import { criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeSessao, atualizarCoracoes } from './ui.js';
import { iniciarPagina } from './pagina.js';

const QUANTOS = 5;
const alvo = document.getElementById('top5');
document.body.append(criarRodape());

// Logos dos serviços de assinatura onde o filme está.
function preencherOndeAssistir(linha, dadosBR) {
  linha.replaceChildren();
  for (const p of situacaoStreaming(dadosBR).provedores) {
    const logoUrl = urlImagem(p.logo_path, 'w45');
    if (logoUrl) {
      const logo = document.createElement('img');
      logo.src = logoUrl;
      logo.alt = p.provider_name;
      logo.title = p.provider_name;
      linha.append(logo);
    } else {
      const nome = document.createElement('span');
      nome.textContent = p.provider_name;
      linha.append(nome);
    }
  }
}

async function carregarTop5() {
  mostrarMensagem(alvo, 'Carregando...');
  let filmes;
  try {
    const dados = await listarTitulos('filme', parametrosDiscover(ESTADO_PADRAO, hojeISO()));
    filmes = dados.results.slice(0, QUANTOS);
  } catch (erro) {
    console.error(erro);
    const botao = erroDeSessao(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: carregarTop5 };
    mostrarMensagem(alvo, mensagemDeErro(erro), botao);
    return;
  }

  if (filmes.length === 0) {
    mostrarMensagem(alvo, 'Nenhum filme em alta agora.');
    return;
  }

  // Os 5 cartões aparecem já, com o número da posição e "Verificando...".
  const linhas = [];
  const cartoes = filmes.map((filme, i) => {
    const cartao = criarCartao(filme);
    const posicao = document.createElement('span');
    posicao.className = 'posicao';
    posicao.textContent = String(i + 1);
    const linha = document.createElement('div');
    linha.className = 'disponibilidade';
    linha.textContent = 'Verificando...';
    cartao.append(posicao, linha);
    linhas.push(linha);
    return cartao;
  });
  alvo.replaceChildren(...cartoes);

  // Depois, onde assistir e trailer de cada um (os 5 ao mesmo tempo).
  // Se um falhar, o cartão dele fica sem logos e sem trailer; os outros seguem.
  await Promise.all(filmes.map(async (filme, i) => {
    try {
      const detalhe = await destaqueFilme(filme.id);
      preencherOndeAssistir(linhas[i], detalhe['watch/providers']?.results?.BR);
      const trailer = escolherTrailer(detalhe.videos?.results);
      if (trailer) cartoes[i].append(criarBotaoTrailer(trailer, filme.title, '▶ Trailer'));
    } catch (erro) {
      console.error(erro);
      linhas[i].replaceChildren();
    }
  }));
}

// Voltando a esta tela pelo histórico, os corações podem estar desatualizados.
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) atualizarCoracoes();
});

await iniciarPagina(); // sem login, vai para login.html e para aqui
carregarTop5();
