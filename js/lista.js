// Lógica da página de lista (index.html).
import { listarFilmes } from './api.js';

const grade = document.getElementById('grade');

async function carregarLista() {
  try {
    const dados = await listarFilmes({
      watch_region: 'BR',
      with_watch_monetization_types: 'flatrate',
      sort_by: 'popularity.desc',
    });
    const lista = document.createElement('ul');
    for (const filme of dados.results) {
      const item = document.createElement('li');
      item.textContent = filme.title;
      lista.append(item);
    }
    grade.replaceChildren(lista);
  } catch (erro) {
    console.error(erro);
  }
}

carregarLista();
