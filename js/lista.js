// Lógica do catálogo (catalogo.html).
// A página mostra filmes OU séries (?tipo=serie) e tem dois modos, decididos pela URL:
//   - listagem: títulos em streaming, com filtros (?servicos=8&genero=28...)
//   - busca:    resultados de uma busca por nome (?busca=matrix)
import { listarTitulos, buscarTitulos, listarProvedores, listarGeneros } from './api.js?v=202612010234';
import {
  ESTADO_PADRAO, lerEstado, estadoParaQuery, parametrosDiscover, manterServicos, manterGenero, hojeISO,
} from './estado.js?v=202612010234';
import { urlImagem, semRepetidos } from './formatar.js?v=202612010234';
import {
  criarCartao, criarRodape, mostrarMensagem, mensagemDeErro, erroDeSessao, atualizarCoracoes,
} from './ui.js?v=202612010234';
import { iniciarPagina } from './pagina.js?v=202612010234';

const grade = document.getElementById('grade');
const filtros = document.getElementById('filtros-dinamicos'); // serviços, gênero, ordem
const botoesTipo = document.querySelectorAll('.seletor-tipo button');
const formBusca = document.getElementById('form-busca');
const campoBusca = formBusca.elements.busca;
const infoBusca = document.getElementById('info-busca');
const tituloBusca = document.getElementById('titulo-busca');
const botaoMais = document.getElementById('carregar-mais');
document.body.append(criarRodape());

// Textos que mudam conforme o tipo escolhido.
const TEXTOS = {
  filme: {
    vazio: 'Nenhum filme encontrado com esses filtros.',
    buscaVazia: 'Nenhum filme encontrado para essa busca.',
    placeholder: 'Buscar filme...',
  },
  serie: {
    vazio: 'Nenhuma série encontrada com esses filtros.',
    buscaVazia: 'Nenhuma série encontrada para essa busca.',
    placeholder: 'Buscar série...',
  },
};

// Troca a URL para o estado dado. pushState cria uma entrada no histórico
// (o botão voltar desfaz); replaceState só substitui a atual.
function irPara(estado, { novaEntrada }) {
  const query = estadoParaQuery(estado);
  if (query === location.search) return; // nada mudou: não duplica o histórico
  const url = 'catalogo.html' + query;
  if (novaEntrada) history.pushState(null, '', url);
  else history.replaceState(null, '', url);
}

// ===== Filtros =====

// Serviços e gêneros de cada tipo, guardados depois da primeira busca
// (trocar de Filmes para Séries e voltar não pede tudo de novo à API).
const cacheFiltros = {};

// Monta serviços, gênero e ordem para o tipo dado. Quem marca os controles
// de acordo com a URL é sincronizarControles(). Devolve false se, enquanto
// esperava a API, a pessoa já trocou de tipo (aí não mexe em nada).
async function montarFiltros(tipo) {
  if (!cacheFiltros[tipo]) {
    const [provedores, generos] = await Promise.all([listarProvedores(tipo), listarGeneros(tipo)]);
    cacheFiltros[tipo] = { provedores, generos };
  }
  // Resposta atrasada de um tipo que não está mais escolhido: ignora.
  // (Sem isso, os serviços de séries poderiam "limpar" a URL de filmes.)
  if (lerEstado(location.search).tipo !== tipo) return false;
  const { provedores, generos } = cacheFiltros[tipo];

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

  filtros.replaceChildren(grupoServicos, seletorGenero, seletorOrdem);

  // Se a URL tem um serviço ou gênero que não virou opção na tela (URL antiga,
  // ou gênero de filme numa lista de séries), ele sai da URL — senão filtraria
  // a lista sem a pessoa conseguir desmarcar.
  const estado = lerEstado(location.search);
  const limpo = manterGenero(
    manterServicos(estado, provedores.map((p) => p.provider_id)),
    generos.map((g) => g.id),
  );
  if (limpo.servicos.length !== estado.servicos.length || limpo.genero !== estado.genero) {
    irPara(limpo, { novaEntrada: false });
    carregarLista();
  }
  sincronizarControles();
  return true;
}

// Qualquer mudança nos filtros aplica na hora (sem botão "Aplicar").
filtros.addEventListener('change', aoMudarFiltro);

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

  for (const botao of botoesTipo) {
    botao.setAttribute('aria-pressed', String(botao.dataset.tipo === estado.tipo));
  }
  campoBusca.placeholder = TEXTOS[estado.tipo].placeholder;
  campoBusca.setAttribute('aria-label', TEXTOS[estado.tipo].placeholder.replace('...', '')); // para leitores de tela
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
    tipo: lerEstado(location.search).tipo, // o tipo é escolhido pelos botões, não aqui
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

// ===== Filmes | Séries =====

// Trocar o tipo: gênero e busca são limpos (os gêneros são outros), serviços
// e ordenação continuam. Cria uma entrada no histórico: voltar desfaz a troca.
for (const botao of botoesTipo) {
  botao.addEventListener('click', () => {
    const atual = lerEstado(location.search);
    const tipo = botao.dataset.tipo;
    if (tipo === atual.tipo) return;
    irPara({ ...ESTADO_PADRAO, tipo, servicos: atual.servicos, ordem: atual.ordem }, { novaEntrada: true });
    sincronizarControles();
    carregarLista();
  });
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

// ===== Grade de títulos =====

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

// Garante que os filtros na tela são do tipo da URL. Os filtros vêm da API:
// se a tentativa falhar (internet caiu, por exemplo), tentamos de novo a cada
// carregamento da lista — assim o "Tentar novamente" também os traz de volta.
let tipoMontado = null; // tipo dos filtros que estão na tela
let montandoFiltros = false;
async function garantirFiltros() {
  const tipo = lerEstado(location.search).tipo;
  if (tipoMontado === tipo || montandoFiltros) return;
  montandoFiltros = true;
  // Tira da tela os filtros do outro tipo enquanto os novos não chegam:
  // um gênero de filme não pode ser escolhido numa lista de séries.
  if (tipoMontado !== null) {
    filtros.replaceChildren();
    tipoMontado = null;
  }
  try {
    if (await montarFiltros(tipo)) tipoMontado = tipo;
  } catch (erro) {
    console.error(erro); // a coluna fica vazia; tentamos de novo no próximo carregamento
  } finally {
    montandoFiltros = false;
  }
  // Se a pessoa trocou de tipo enquanto montávamos, monta o tipo novo.
  // (Só quando o tipo mudou: assim uma falha repetida não vira um laço infinito.)
  if (lerEstado(location.search).tipo !== tipo) garantirFiltros();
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
      mostrarMensagem(grade, estado.busca ? TEXTOS[estado.tipo].buscaVazia : TEXTOS[estado.tipo].vazio);
      return;
    }
    idsMostrados = new Set();
    grade.replaceChildren(...semRepetidos(dados.results, idsMostrados).map((filme) => criarCartao(filme)));
    atualizarPaginacao(dados);
  } catch (erro) {
    if (minhaRequisicao !== requisicaoAtual) return;
    console.error(erro);
    const botao = erroDeSessao(erro) ? undefined : { texto: 'Tentar novamente', aoClicar: carregarLista };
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
await iniciarPagina(); // sem login, vai para login.html e para aqui
sincronizarControles();
carregarLista();

// Ao voltar para esta página pelo botão voltar, os corações podem estar
// desatualizados (a pessoa pode ter favoritado na página do filme).
window.addEventListener('pageshow', () => atualizarCoracoes());
