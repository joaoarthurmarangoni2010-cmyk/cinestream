// Lógica da página "Meus favoritos" (favoritos.html).
// 1) Busca os favoritos da conta e mostra os cartões.
// 2) Depois pergunta ao TMDB, filme por filme (no máximo 5 de cada vez),
//    se cada um ainda está em streaming, e preenche a linha embaixo do cartão.
import { provedoresTitulo } from './api.js?v=202612010240';
import { situacaoStreaming, emParalelo } from './favoritos.js?v=202612010240';
import { carregarFavoritos } from './favoritos-conta.js?v=202612010240';
import { urlImagem } from './formatar.js?v=202612010240';
import { criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeSessao } from './ui.js?v=202612010240';
import { iniciarPagina } from './pagina.js?v=202612010240';

const grade = document.getElementById('grade');
const titulo = document.getElementById('titulo-favoritos');
const aviso = document.getElementById('aviso-favoritos');
document.body.append(criarRodape());

const TEXTO_VAZIO = 'Você ainda não tem favoritos. Toque no ♡ de um filme ou série para guardar aqui.';
const TEXTO_FALHA = 'Não foi possível carregar seus favoritos. Verifique sua internet e recarregue a página.';

// Cada montagem da página ganha um número. Respostas da API que chegarem
// depois de uma montagem mais nova são ignoradas.
let montagemAtual = 0;

function mostrarAviso(texto) {
  aviso.textContent = texto;
  aviso.hidden = false;
}

function atualizarTitulo() {
  const total = grade.querySelectorAll('.cartao').length;
  titulo.textContent = `Meus favoritos (${total})`;
  if (total === 0) mostrarMensagem(grade, TEXTO_VAZIO);
}

// Preenche a linha de disponibilidade de um cartão.
function mostrarSituacao(linha, situacao) {
  linha.replaceChildren();
  if (!situacao.disponivel) {
    linha.classList.add('indisponivel');
    linha.textContent = 'Não está em streaming no momento';
    return;
  }
  for (const p of situacao.provedores) {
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

async function montarPagina() {
  const minhaMontagem = ++montagemAtual;
  aviso.hidden = true;

  let favoritos;
  try {
    favoritos = await carregarFavoritos();
  } catch (erro) {
    console.error(erro);
    if (minhaMontagem === montagemAtual) mostrarAviso(TEXTO_FALHA);
    return;
  }
  if (minhaMontagem !== montagemAtual) return; // uma montagem mais nova já começou

  // Cartões na hora, cada um com sua linha "Verificando...".
  const linhas = [];
  const cartoes = favoritos.map((favorito) => {
    const cartao = criarCartao(favorito, (aindaFavorito) => {
      if (!aindaFavorito) { // desfavoritou aqui: some da lista na hora
        cartao.remove();
        atualizarTitulo();
      }
    });
    const linha = document.createElement('div');
    linha.className = 'disponibilidade';
    // Aqui filmes e séries aparecem juntos: a etiqueta diz quem é série.
    if (favorito.tipo === 'serie') {
      const etiqueta = document.createElement('span');
      etiqueta.className = 'etiqueta-tipo';
      etiqueta.textContent = 'Série';
      cartao.append(etiqueta);
    }
    linha.textContent = 'Verificando...';
    cartao.append(linha);
    linhas.push(linha);
    return cartao;
  });
  grade.replaceChildren(...cartoes);
  atualizarTitulo();

  // Disponibilidade de cada um. Um erro num filme não atrapalha os outros.
  let erroDeSessaoVisto = null;
  await emParalelo(favoritos, 5, async (favorito) => {
    const i = favoritos.indexOf(favorito);
    try {
      const dadosBR = await provedoresTitulo(favorito.tipo, favorito.id);
      if (minhaMontagem !== montagemAtual) return;
      mostrarSituacao(linhas[i], situacaoStreaming(dadosBR));
    } catch (erro) {
      if (minhaMontagem !== montagemAtual) return;
      console.error(erro);
      linhas[i].textContent = 'Não foi possível verificar';
      if (erroDeSessao(erro)) erroDeSessaoVisto = erro;
    }
  });

  // Sessão expirada: um aviso só, no topo, em vez de repetir em cada cartão.
  if (erroDeSessaoVisto && minhaMontagem === montagemAtual) {
    mostrarAviso(mensagemDeErro(erroDeSessaoVisto));
  }
}

// Voltando a esta página pelo botão voltar, a pessoa pode ter (des)favoritado
// algo na página do filme: montamos tudo de novo.
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) montarPagina();
});

await iniciarPagina(); // sem login, vai para login.html e para aqui
montarPagina();
