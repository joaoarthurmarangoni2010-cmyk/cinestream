// Lógica da página de lista (index.html).
import { listarFilmes } from './api.js';
import { criarCartao, criarRodape } from './ui.js';

const grade = document.getElementById('grade');
document.body.append(criarRodape());

async function carregarLista() {
  try {
    const dados = await listarFilmes({
      watch_region: 'BR',
      with_watch_monetization_types: 'flatrate',
      sort_by: 'popularity.desc',
    });
    grade.replaceChildren(...dados.results.map(criarCartao));
  } catch (erro) {
    console.error(erro);
  }
}

carregarLista();
