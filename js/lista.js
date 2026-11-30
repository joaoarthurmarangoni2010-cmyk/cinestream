// Lógica da página de lista (index.html).
import { listarFilmes, listarProvedores, listarGeneros } from './api.js';
import { lerEstado, estadoParaQuery, parametrosDiscover } from './estado.js';
import { urlImagem } from './formatar.js';
import { criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeChave } from './ui.js';

const grade = document.getElementById('grade');
const filtros = document.getElementById('filtros');
document.body.append(criarRodape());

// Data de hoje no fuso do computador, no formato AAAA-MM-DD.
function hojeISO() {
  return new Date().toLocaleDateString('en-CA');
}

// ===== Filtros =====

// Monta a coluna de filtros uma vez, com os controles já marcados
// de acordo com o estado que está na URL.
async function montarFiltros() {
  const estado = lerEstado(location.search);
  const [provedores, generos] = await Promise.all([listarProvedores(), listarGeneros()]);

  const titulo = document.createElement('h2');
  titulo.textContent = 'Filtros';

  // Serviços: um checkbox para cada.
  const grupoServicos = document.createElement('fieldset');
  grupoServicos.className = 'grupo-servicos';
  const legenda = document.createElement('legend');
  legenda.textContent = 'Serviços';
  grupoServicos.append(legenda);
  for (const p of provedores) {
    const rotulo = document.createElement('label');
    rotulo.className = 'servico';
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.name = 'servico';
    caixa.value = p.provider_id;
    caixa.checked = estado.servicos.includes(p.provider_id);
    const logo = document.createElement('img');
    logo.src = urlImagem(p.logo_path, 'w45');
    logo.alt = '';
    const nome = document.createElement('span');
    nome.textContent = p.provider_name;
    rotulo.append(caixa, logo, nome);
    grupoServicos.append(rotulo);
  }

  // Gênero: um select com "Todos" + a lista do TMDB.
  const seletorGenero = criarSelect('genero', 'Gênero', [
    ['', 'Todos'],
    ...generos.map((g) => [String(g.id), g.name]),
  ], estado.genero === null ? '' : String(estado.genero));

  // Ordenação.
  const seletorOrdem = criarSelect('ordem', 'Ordenar por', [
    ['popularidade', 'Popularidade'],
    ['avaliacao', 'Melhor avaliados'],
    ['recentes', 'Mais recentes'],
  ], estado.ordem);

  filtros.replaceChildren(titulo, grupoServicos, seletorGenero, seletorOrdem);
  // Qualquer mudança aplica na hora (sem botão "Aplicar").
  filtros.addEventListener('change', aoMudarFiltro);
}

function criarSelect(nome, textoRotulo, opcoes, valorAtual) {
  const rotulo = document.createElement('label');
  rotulo.className = 'campo';
  const texto = document.createElement('span');
  texto.textContent = textoRotulo;
  const select = document.createElement('select');
  select.name = nome;
  for (const [valor, nomeOpcao] of opcoes) {
    const opcao = document.createElement('option');
    opcao.value = valor;
    opcao.textContent = nomeOpcao;
    select.append(opcao);
  }
  select.value = valorAtual;
  rotulo.append(texto, select);
  return rotulo;
}

// Lê os controles da tela e devolve o estado correspondente.
function estadoDosFiltros() {
  const servicos = [...filtros.querySelectorAll('input[name="servico"]:checked')]
    .map((caixa) => Number(caixa.value));
  const genero = filtros.querySelector('select[name="genero"]').value;
  return {
    servicos,
    genero: genero === '' ? null : Number(genero),
    ordem: filtros.querySelector('select[name="ordem"]').value,
    busca: '',
  };
}

function aoMudarFiltro() {
  const estado = estadoDosFiltros();
  // replaceState: atualiza a URL sem criar uma entrada nova no histórico.
  history.replaceState(null, '', 'index.html' + estadoParaQuery(estado));
  carregarLista();
}

// ===== Grade de filmes =====

const botaoMais = document.getElementById('carregar-mais');
const LIMITE_PAGINAS = 500; // o TMDB não devolve além da página 500
let paginaAtual = 0;
// Cada carregamento ganha um número. Se o usuário mudar o filtro antes
// da resposta anterior chegar, a resposta antiga é ignorada.
let requisicaoAtual = 0;

function buscarPagina(estado, pagina) {
  return listarFilmes(parametrosDiscover(estado, hojeISO()), pagina);
}

function atualizarPaginacao(dados) {
  paginaAtual = dados.page;
  botaoMais.hidden = paginaAtual >= Math.min(dados.total_pages, LIMITE_PAGINAS);
}

// Carrega a página 1 do zero (ao abrir a página ou mudar um filtro).
async function carregarLista() {
  const minhaRequisicao = ++requisicaoAtual;
  const estado = lerEstado(location.search);
  botaoMais.hidden = true;
  mostrarMensagem(grade, 'Carregando...');
  try {
    const dados = await buscarPagina(estado, 1);
    if (minhaRequisicao !== requisicaoAtual) return; // resposta velha
    if (dados.results.length === 0) {
      mostrarMensagem(grade, 'Nenhum filme encontrado com esses filtros.');
      return;
    }
    grade.replaceChildren(...dados.results.map(criarCartao));
    atualizarPaginacao(dados);
  } catch (erro) {
    if (minhaRequisicao !== requisicaoAtual) return;
    console.error(erro);
    const botao = erroDeChave(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: carregarLista };
    mostrarMensagem(grade, mensagemDeErro(erro), botao);
  }
}

// Busca a próxima página e acrescenta os filmes no fim da grade.
async function carregarMais() {
  const minhaRequisicao = requisicaoAtual;
  botaoMais.disabled = true;
  try {
    const dados = await buscarPagina(lerEstado(location.search), paginaAtual + 1);
    if (minhaRequisicao !== requisicaoAtual) return;
    grade.append(...dados.results.map(criarCartao));
    atualizarPaginacao(dados);
    botaoMais.textContent = 'Carregar mais';
  } catch (erro) {
    console.error(erro);
    botaoMais.textContent = 'Falhou — tentar novamente';
  } finally {
    botaoMais.disabled = false;
  }
}

botaoMais.addEventListener('click', carregarMais);

montarFiltros().catch((erro) => console.error(erro));
carregarLista();
