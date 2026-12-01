// Página do ator (ator.html?id=123): só o que dá para assistir AGORA com ele,
// nos streamings por assinatura no Brasil.
// - Filmes: o TMDB já responde numa busca só ("filmes com essa pessoa em streaming no BR").
// - Séries: não existe essa busca pronta; conferimos as séries do ator uma a uma
//   (no máximo 5 ao mesmo tempo).
import { detalhesPessoa, listarTitulos, provedoresTitulo } from './api.js?v=202612010240';
import { ESTADO_PADRAO, parametrosDiscover, hojeISO } from './estado.js?v=202612010240';
import { situacaoStreaming, emParalelo } from './favoritos.js?v=202612010240';
import { urlImagem, semRepetidos } from './formatar.js?v=202612010240';
import { iniciais } from './creditos.js?v=202612010240';
import { seriesParaConferir, resumirBiografia } from './pessoa.js?v=202612010240';
import { normalizar } from './tipos.js?v=202612010240';
import { criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeSessao, atualizarCoracoes } from './ui.js?v=202612010240';
import { iniciarPagina } from './pagina.js?v=202612010240';

const alvo = document.getElementById('ator');
document.body.append(criarRodape());

const LIMITE_BIOGRAFIA = 400;
const PAGINAS_DE_FILMES = 3; // até 60 filmes
const NADA = 'Nada disponível em streaming agora.';

// Atalho para criar um elemento com classe e texto.
function el(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// Foto, nome e biografia curta (com "ler mais").
function criarTopo(pessoa, biografia) {
  const topo = el('div', 'topo-ator');
  const foto = urlImagem(pessoa.profile_path, 'w185');
  if (foto) {
    const img = document.createElement('img');
    img.src = foto;
    img.alt = `Foto de ${pessoa.name}`;
    topo.append(img);
  } else {
    topo.append(el('span', 'sem-foto', iniciais(pessoa.name)));
  }

  const texto = el('div');
  texto.append(el('h1', '', pessoa.name));
  const { resumo, cortada } = resumirBiografia(biografia, LIMITE_BIOGRAFIA);
  if (resumo) {
    const p = el('p', 'biografia', resumo);
    texto.append(p);
    if (cortada) {
      const lerMais = el('button', 'ler-mais', 'ler mais');
      lerMais.type = 'button';
      lerMais.addEventListener('click', () => {
        p.textContent = biografia.trim();
        lerMais.remove();
      });
      texto.append(lerMais);
    }
  }
  topo.append(texto);
  return topo;
}

// Uma seção "Filmes/Séries para assistir agora (N)" com a sua grade.
function criarSecao(titulo) {
  const secao = el('section', 'secao-ator');
  const h2 = el('h2', '', `${titulo} para assistir agora`);
  const grade = el('div', 'grade-ator');
  secao.append(h2, grade);
  return { secao, h2, grade, titulo };
}

// "total" pode ser maior que os itens mostrados (só buscamos 3 páginas de filmes).
// "aviso" aparece embaixo quando parte da busca falhou.
function mostrarResultado(parte, itens, total = itens.length, aviso = '') {
  const contagem = total > itens.length ? `mostrando ${itens.length} de ${total}` : String(itens.length);
  parte.h2.textContent = `${parte.titulo} para assistir agora (${contagem})`;
  if (itens.length === 0) mostrarMensagem(parte.grade, NADA);
  else parte.grade.replaceChildren(...itens.map((item) => criarCartao(item)));
  if (aviso) parte.secao.append(el('p', 'aviso', aviso));
}

// Filmes: até 3 páginas do "discover" com o ator no elenco. Se a 1ª página
// falhar, é erro; se uma página seguinte falhar, mostramos o que já veio.
async function buscarFilmes(id) {
  const parametros = { ...parametrosDiscover(ESTADO_PADRAO, hojeISO()), with_cast: id };
  const primeira = await listarTitulos('filme', parametros, 1);
  const vistos = new Set();
  const filmes = semRepetidos(primeira.results, vistos); // o TMDB às vezes repete entre páginas
  const ultima = Math.min(primeira.total_pages, PAGINAS_DE_FILMES);
  let aviso = '';
  for (let pagina = 2; pagina <= ultima; pagina++) {
    try {
      filmes.push(...semRepetidos((await listarTitulos('filme', parametros, pagina)).results, vistos));
    } catch (erro) {
      console.error(erro);
      aviso = 'Não foi possível carregar todos os filmes.';
      break;
    }
  }
  return { filmes, total: primeira.total_results, aviso };
}

// Séries: confere uma a uma e fica só com as que estão em streaming por assinatura.
// Conta as falhas: "nada disponível" só pode ser dito se a conferência funcionou.
async function buscarSeries(creditos) {
  const candidatas = seriesParaConferir(creditos).map((s) => normalizar(s, 'serie'));
  let falhas = 0;
  let ultimoErro = null;
  const disponivel = await emParalelo(candidatas, 5, async (serie) => {
    try {
      return situacaoStreaming(await provedoresTitulo('serie', serie.id)).disponivel;
    } catch (erro) {
      console.error(erro);
      falhas++;
      ultimoErro = erro;
      return false;
    }
  });
  // Todas falharam (ex.: internet caiu): é erro, não "nada disponível".
  if (candidatas.length > 0 && falhas === candidatas.length) throw ultimoErro;
  const series = candidatas.filter((_, i) => disponivel[i]);
  const aviso = falhas > 0 ? 'Algumas séries não puderam ser verificadas.' : '';
  return { series, aviso };
}

async function carregarAtor() {
  const id = new URLSearchParams(location.search).get('id');
  if (!/^\d+$/.test(id ?? '')) {
    mostrarMensagem(alvo, 'Pessoa não encontrada.');
    return;
  }
  mostrarMensagem(alvo, 'Carregando...');

  let pessoa;
  try {
    pessoa = await detalhesPessoa(id);
  } catch (erro) {
    console.error(erro);
    if (erro.status === 404) return mostrarMensagem(alvo, 'Pessoa não encontrada.');
    const botao = erroDeSessao(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: carregarAtor };
    return mostrarMensagem(alvo, mensagemDeErro(erro), botao);
  }
  document.title = `${pessoa.name} – CineStream`;

  // Biografia: em português; se não houver, em inglês; se não houver, nenhuma.
  let biografia = pessoa.biography ?? '';
  if (!biografia.trim()) {
    try {
      biografia = (await detalhesPessoa(id, 'en-US')).biography ?? '';
    } catch (erro) {
      console.error(erro);
    }
  }

  const filmes = criarSecao('Filmes');
  const series = criarSecao('Séries');
  mostrarMensagem(filmes.grade, 'Verificando...');
  mostrarMensagem(series.grade, 'Verificando...');
  alvo.replaceChildren(criarTopo(pessoa, biografia), filmes.secao, series.secao);

  // As duas partes correm ao mesmo tempo; cada uma aparece quando fica pronta.
  const tarefaFilmes = buscarFilmes(id)
    .then(({ filmes: lista, total, aviso }) => mostrarResultado(filmes, lista, total, aviso))
    .catch((erro) => {
      console.error(erro);
      mostrarMensagem(filmes.grade, mensagemDeErro(erro));
    });
  const tarefaSeries = buscarSeries(pessoa.combined_credits)
    .then(({ series: lista, aviso }) => mostrarResultado(series, lista, lista.length, aviso))
    .catch((erro) => {
      console.error(erro);
      mostrarMensagem(series.grade, mensagemDeErro(erro));
    });
  await Promise.all([tarefaFilmes, tarefaSeries]);
}

// Voltando a esta página pelo histórico, os corações podem estar desatualizados.
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) atualizarCoracoes();
});

await iniciarPagina(); // sem login, vai para login.html e para aqui
carregarAtor();
