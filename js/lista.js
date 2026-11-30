// Lógica da página de lista (index.html).
import { listarFilmes, listarProvedores, listarGeneros } from './api.js';
import { lerEstado, estadoParaQuery, parametrosDiscover } from './estado.js';
import { urlImagem } from './formatar.js';
import { criarCartao, criarRodape } from './ui.js';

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

async function carregarLista() {
  const estado = lerEstado(location.search);
  try {
    const dados = await listarFilmes(parametrosDiscover(estado, hojeISO()));
    grade.replaceChildren(...dados.results.map(criarCartao));
  } catch (erro) {
    console.error(erro);
  }
}

montarFiltros().catch((erro) => console.error(erro));
carregarLista();
