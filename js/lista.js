// Lógica da página de lista (index.html).
// A página tem dois modos, decididos pela URL:
//   - listagem: filmes em streaming, com filtros (?servicos=8&genero=28...)
//   - busca:    resultados de uma busca por nome (?busca=matrix)
import { listarTitulos, buscarTitulos, listarProvedores, listarGeneros } from './api.js';
import { lerEstado, estadoParaQuery, parametrosDiscover, manterServicos } from './estado.js';
import { urlImagem, semRepetidos } from './formatar.js';
import {
  criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeChave, atualizarCoracoes,
} from './ui.js';

const grade = document.getElementById('grade');
const filtros = document.getElementById('filtros');
const formBusca = document.getElementById('form-busca');
const campoBusca = formBusca.elements.busca;
const infoBusca = document.getElementById('info-busca');
const tituloBusca = document.getElementById('titulo-busca');
const botaoMais = document.getElementById('carregar-mais');
document.body.append(criarRodape());

// Data de hoje no fuso do computador, no formato AAAA-MM-DD.
function hojeISO() {
  return new Date().toLocaleDateString('en-CA');
}

// Troca a URL para o estado dado. pushState cria uma entrada no histórico
// (o botão voltar desfaz); replaceState só substitui a atual.
function irPara(estado, { novaEntrada }) {
  const query = estadoParaQuery(estado);
  if (query === location.search) return; // nada mudou: não duplica o histórico
  const url = 'index.html' + query;
  if (novaEntrada) history.pushState(null, '', url);
  else history.replaceState(null, '', url);
}

// ===== Filtros =====

// Monta a coluna de filtros (uma vez só). Quem marca os controles
// de acordo com a URL é sincronizarControles().
async function montarFiltros() {
  const tipo = lerEstado(location.search).tipo;
  const [provedores, generos] = await Promise.all([listarProvedores(tipo), listarGeneros(tipo)]);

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
    rotulo.append(caixa);
    const logoUrl = urlImagem(p.logo_path, 'w45');
    if (logoUrl) { // sem logo, mostramos só o nome (nada de imagem quebrada)
      const logo = document.createElement('img');
      logo.src = logoUrl;
      logo.alt = '';
      rotulo.append(logo);
    }
    const nome = document.createElement('span');
    nome.textContent = p.provider_name;
    rotulo.append(nome);
    grupoServicos.append(rotulo);
  }

  // Gênero: um select com "Todos" + a lista do TMDB.
  const seletorGenero = criarSelect('genero', 'Gênero', [
    ['', 'Todos'],
    ...generos.map((g) => [String(g.id), g.name]),
  ]);

  // Ordenação.
  const seletorOrdem = criarSelect('ordem', 'Ordenar por', [
    ['popularidade', 'Popularidade'],
    ['avaliacao', 'Melhor avaliados'],
    ['recentes', 'Mais recentes'],
  ]);

  filtros.replaceChildren(titulo, grupoServicos, seletorGenero, seletorOrdem);

  // Se a URL tem um serviço que não virou checkbox, ele sai da URL
  // (senão filtraria a lista sem a pessoa conseguir desmarcar).
  const estado = lerEstado(location.search);
  const limpo = manterServicos(estado, provedores.map((p) => p.provider_id));
  if (limpo.servicos.length !== estado.servicos.length) {
    irPara(limpo, { novaEntrada: false });
    carregarLista();
  }
  sincronizarControles();
  // Qualquer mudança aplica na hora (sem botão "Aplicar").
  filtros.addEventListener('change', aoMudarFiltro);
}

function criarSelect(nome, textoRotulo, opcoes) {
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
  rotulo.append(texto, select);
  return rotulo;
}

// Deixa a tela (filtros, campo de busca, aviso) igual ao que está na URL.
// Chamada ao abrir a página e quando o usuário usa voltar/avançar.
function sincronizarControles() {
  const estado = lerEstado(location.search);
  const buscando = estado.busca !== '';

  campoBusca.value = estado.busca;
  infoBusca.hidden = !buscando;
  tituloBusca.textContent = `Resultados para "${estado.busca}"`;

  for (const caixa of filtros.querySelectorAll('input[name="servico"]')) {
    caixa.checked = estado.servicos.includes(Number(caixa.value));
  }
  const genero = filtros.querySelector('select[name="genero"]');
  const ordem = filtros.querySelector('select[name="ordem"]');
  if (genero) genero.value = estado.genero === null ? '' : String(estado.genero);
  if (ordem) ordem.value = estado.ordem;

  // A busca do TMDB não aceita esses filtros, então eles ficam desativados.
  for (const controle of filtros.querySelectorAll('input, select')) {
    controle.disabled = buscando;
  }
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
  irPara(estadoDosFiltros(), { novaEntrada: false });
  carregarLista();
}

// ===== Busca =====

// Mantém os filtros guardados na URL, para que "Limpar busca" volte a eles.
function mudarBusca(texto) {
  const estado = { ...lerEstado(location.search), busca: texto };
  irPara(estado, { novaEntrada: true });
  sincronizarControles();
  carregarLista();
}

formBusca.addEventListener('submit', (evento) => {
  evento.preventDefault(); // o formulário não recarrega a página
  mudarBusca(campoBusca.value.trim()); // texto vazio = limpar a busca
});

document.getElementById('limpar-busca').addEventListener('click', () => mudarBusca(''));

// Botões voltar/avançar do navegador.
window.addEventListener('popstate', () => {
  sincronizarControles();
  carregarLista();
});

// ===== Grade de filmes =====

const LIMITE_PAGINAS = 500; // o TMDB não devolve além da página 500
let paginaAtual = 0;
// Cada carregamento ganha um número. Se o usuário mudar o filtro antes
// da resposta anterior chegar, a resposta antiga é ignorada.
let requisicaoAtual = 0;
// Ids dos filmes já na grade, para "Carregar mais" não repetir nenhum.
let idsMostrados = new Set();

function buscarPagina(estado, pagina) {
  if (estado.busca) return buscarTitulos(estado.tipo, estado.busca, pagina);
  return listarTitulos(estado.tipo, parametrosDiscover(estado, hojeISO()), pagina);
}

function atualizarPaginacao(dados) {
  paginaAtual = dados.page;
  botaoMais.hidden = paginaAtual >= Math.min(dados.total_pages, LIMITE_PAGINAS);
}

// Os filtros vêm da API. Se a primeira tentativa falhar (internet caiu, por
// exemplo), tentamos de novo a cada carregamento da lista — assim o
// "Tentar novamente" também traz os filtros de volta.
let filtrosMontados = false;
let montandoFiltros = false;
async function garantirFiltros() {
  if (filtrosMontados || montandoFiltros) return;
  montandoFiltros = true;
  try {
    await montarFiltros();
    filtrosMontados = true;
  } catch (erro) {
    console.error(erro);
  } finally {
    montandoFiltros = false;
  }
}

// Carrega a página 1 do zero (ao abrir a página, mudar filtro ou buscar).
async function carregarLista() {
  garantirFiltros(); // não precisa esperar: os filtros aparecem quando chegarem
  const minhaRequisicao = ++requisicaoAtual;
  const estado = lerEstado(location.search);
  botaoMais.hidden = true;
  botaoMais.textContent = 'Carregar mais';
  mostrarMensagem(grade, 'Carregando...');
  try {
    const dados = await buscarPagina(estado, 1);
    if (minhaRequisicao !== requisicaoAtual) return; // resposta velha
    if (dados.results.length === 0) {
      mostrarMensagem(grade, estado.busca
        ? 'Nenhum filme encontrado para essa busca.'
        : 'Nenhum filme encontrado com esses filtros.');
      return;
    }
    idsMostrados = new Set();
    grade.replaceChildren(...semRepetidos(dados.results, idsMostrados).map((filme) => criarCartao(filme)));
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
    // Se a página vier toda repetida, nada é acrescentado, mas o botão
    // continua lá para buscar a seguinte.
    grade.append(...semRepetidos(dados.results, idsMostrados).map((filme) => criarCartao(filme)));
    atualizarPaginacao(dados);
    botaoMais.textContent = 'Carregar mais';
  } catch (erro) {
    if (minhaRequisicao !== requisicaoAtual) return; // falha de uma lista antiga
    console.error(erro);
    botaoMais.textContent = 'Falhou — tentar novamente';
  } finally {
    botaoMais.disabled = false;
  }
}

botaoMais.addEventListener('click', carregarMais);

// ===== Início =====
sincronizarControles();
carregarLista();

// Ao voltar para esta página pelo botão voltar, os corações podem estar
// desatualizados (a pessoa pode ter favoritado na página do filme).
window.addEventListener('pageshow', () => atualizarCoracoes());
