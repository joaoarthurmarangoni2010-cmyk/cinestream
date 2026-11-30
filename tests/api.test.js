import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarUrl, carregarChave } from '../js/api.js';

test('montarUrl junta base, chave e idioma', () => {
  const url = new URL(montarUrl('/discover/movie', { page: 2 }, 'K'));
  assert.deepStrictEqual(url.origin + url.pathname, 'https://api.themoviedb.org/3/discover/movie');
  assert.deepStrictEqual(url.searchParams.get('api_key'), 'K');
  assert.deepStrictEqual(url.searchParams.get('language'), 'pt-BR');
  assert.deepStrictEqual(url.searchParams.get('page'), '2');
});

test('montarUrl ignora parâmetros vazios', () => {
  const url = new URL(montarUrl('/x', { a: undefined, b: null, c: '', d: 0 }, 'K'));
  assert.deepStrictEqual(
    [url.searchParams.has('a'), url.searchParams.has('b'), url.searchParams.has('c'), url.searchParams.get('d')],
    [false, false, false, '0']);
});

test('montarUrl codifica acentos, espaços e &', () => {
  const url = new URL(montarUrl('/search/movie', { query: 'amor & ódio' }, 'K'));
  assert.deepStrictEqual(url.searchParams.get('query'), 'amor & ódio');
});

test('carregarChave sem config.js lança sem-chave', async () => {
  await assert.rejects(
    carregarChave(() => Promise.reject(new Error('404'))),
    (e) => e.codigo === 'sem-chave');
});

test('carregarChave com chave modelo lança sem-chave', async () => {
  await assert.rejects(
    carregarChave(() => Promise.resolve({ API_KEY: 'COLE_SUA_CHAVE_AQUI' })),
    (e) => e.codigo === 'sem-chave');
});
