import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarUrl, escolherProvedores, PARAMETROS_DETALHES, PARAMETROS_DESTAQUE } from '../js/api.js';

const BASE = 'https://x.supabase.co';

const prov = (id, br, mundial = 0) => ({ provider_id: id, display_priority: mundial, display_priorities: { BR: br } });

test('escolherProvedores ordena pela prioridade do Brasil, não a mundial', () => {
  const lista = [prov(337, 5, 1), prov(8, 0, 9), prov(1899, 10, 2)];
  assert.deepStrictEqual(escolherProvedores(lista).map((p) => p.provider_id), [8, 337, 1899]);
});

test('escolherProvedores tira lojas de aluguel/compra e o JustWatch TV', () => {
  const lista = [prov(8, 0), prov(2, 1), prov(10, 2), prov(2791, 3), prov(307, 4)];
  assert.deepStrictEqual(escolherProvedores(lista).map((p) => p.provider_id), [8, 307]);
});

test('escolherProvedores limita a 10 e põe quem não tem prioridade BR no fim', () => {
  const lista = Array.from({ length: 12 }, (_, i) => prov(100 + i, 11 - i));
  lista.push({ provider_id: 999, display_priority: 0 });
  const ids = escolherProvedores(lista).map((p) => p.provider_id);
  assert.deepStrictEqual(ids.length, 10);
  assert.deepStrictEqual(ids[0], 111);
  assert.ok(!ids.includes(999));
});

test('montarUrl aponta para o intermediário, sem chave do TMDB', () => {
  const url = new URL(montarUrl('/discover/movie', { page: 2 }, BASE));
  assert.deepStrictEqual(url.origin + url.pathname, 'https://x.supabase.co/functions/v1/tmdb');
  assert.deepStrictEqual(url.searchParams.get('caminho'), '/discover/movie');
  assert.deepStrictEqual(url.searchParams.get('language'), 'pt-BR');
  assert.deepStrictEqual(url.searchParams.get('page'), '2');
  assert.equal(url.searchParams.has('api_key'), false);
});

test('montarUrl ignora parâmetros vazios', () => {
  const url = new URL(montarUrl('/x', { a: undefined, b: null, c: '', d: 0 }, BASE));
  assert.deepStrictEqual(
    [url.searchParams.has('a'), url.searchParams.has('b'), url.searchParams.has('c'), url.searchParams.get('d')],
    [false, false, false, '0']);
});

test('montarUrl codifica acentos, espaços e &', () => {
  const url = new URL(montarUrl('/search/movie', { query: 'amor & ódio' }, BASE));
  assert.deepStrictEqual(url.searchParams.get('query'), 'amor & ódio');
});

test('PARAMETROS_DETALHES pede trailer e créditos em pt e en', () => {
  const url = new URL(montarUrl('/movie/603', PARAMETROS_DETALHES, BASE));
  assert.deepStrictEqual([url.searchParams.get('append_to_response'), url.searchParams.get('include_video_language')],
    ['watch/providers,videos,credits', 'pt,en,null']);
});

test('PARAMETROS_DESTAQUE pede onde assistir e trailer, sem créditos', () => assert.deepStrictEqual(
  PARAMETROS_DESTAQUE, { append_to_response: 'watch/providers,videos', include_video_language: 'pt,en,null' }));
