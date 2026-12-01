// Tela inicial "Em alta" (index.html): os 5 filmes e as 5 séries mais populares
// agora entre os disponíveis por assinatura no Brasil.
// Cada fileira:
// 1) busca a lista (a mesma do catálogo, ordenada por popularidade) e mostra os 5;
// 2) depois, para cada um, busca onde assistir e o trailer, e completa o cartão.
// As duas fileiras carregam ao mesmo tempo, e uma falhar não atrapalha a outra.
import { listarTitulos, destaqueTitulo } from './api.js?v=202612010234';
import { ESTADO_PADRAO, parametrosDiscover, hojeISO } from './estado.js?v=202612010234';
import { situacaoStreaming } from './favoritos.js?v=202612010234';
import { urlImagem } from './formatar.js?v=202612010234';
import { escolherTrailer } from './creditos.js?v=202612010234';
import { criarBotaoTrailer } from './trailer.js?v=202612010234';
import { criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeSessao, atualizarCoracoes } from './ui.js?v=202612010234';
import { iniciarPagina } from './pagina.js?v=202612010234';

const QUANTOS = 5;
const FILEIRAS = {
  filme: { alvo: document.getElementById('top5-filmes'), vazio: 'Nenhum filme em alta agora.' },
  serie: { alvo: document.getElementById('top5-series'), vazio: 'Nenhuma série em alta agora.' },
};
document.body.append(criarRodape());

// Logos dos serviços de assinatura onde o título está.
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

// Monta a fileira de um tipo ('filme' ou 'serie').
async function carregarTop5(tipo) {
  const { alvo, vazio } = FILEIRAS[tipo];
  mostrarMensagem(alvo, 'Carregando...');
  let titulos;
  try {
    const estado = { ...ESTADO_PADRAO, tipo };
    const dados = await listarTitulos(tipo, parametrosDiscover(estado, hojeISO()));
    titulos = dados.results.slice(0, QUANTOS);
  } catch (erro) {
    console.error(erro);
    const botao = erroDeSessao(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: () => carregarTop5(tipo) };
    mostrarMensagem(alvo, mensagemDeErro(erro), botao);
    return;
  }

  if (titulos.length === 0) {
    mostrarMensagem(alvo, vazio);
    return;
  }

  // Os 5 cartões aparecem já, com o número da posição e "Verificando...".
  const linhas = [];
  const cartoes = titulos.map((titulo, i) => {
    const cartao = criarCartao(titulo);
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
  await Promise.all(titulos.map(async (titulo, i) => {
    try {
      const detalhe = await destaqueTitulo(tipo, titulo.id);
      preencherOndeAssistir(linhas[i], detalhe['watch/providers']?.results?.BR);
      const trailer = escolherTrailer(detalhe.videos?.results);
      if (trailer) cartoes[i].append(criarBotaoTrailer(trailer, titulo.title, '▶ Trailer'));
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
carregarTop5('filme');
carregarTop5('serie');
