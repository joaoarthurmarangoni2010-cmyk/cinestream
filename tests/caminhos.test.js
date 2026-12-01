import { test } from 'node:test';
import assert from 'node:assert/strict';
// O Node 26 importa .ts direto (ele só remove os tipos).
import { caminhoPermitido, montarUrlTmdb } from '../supabase/functions/tmdb/index.ts';

test('caminhoPermitido aceita os caminhos do app', () => {
  for (const c of ['/discover/movie', '/discover/tv', '/search/tv', '/movie/603', '/tv/1396',
    '/movie/603/watch/providers', '/tv/1/watch/providers', '/watch/providers/movie', '/genre/tv/list']) {
    assert.equal(caminhoPermitido(c), true, c);
  }
});

test('caminhoPermitido recusa o resto', () => {
  for (const c of ['', '/account', '/movie/abc', '/movie/603/credits', '/discover/person',
    '/movie/603/../../account', '/genre/movie/list?x=1', 'https://evil.com']) {
    assert.equal(caminhoPermitido(c), false, c);
  }
});

test('montarUrlTmdb põe a chave do servidor por último', () => {
  const u = new URL(montarUrlTmdb('/discover/movie', new URLSearchParams('page=2&api_key=falsa'), 'SEGREDO'));
  assert.deepStrictEqual(
    [u.origin + u.pathname, u.searchParams.get('page'), u.searchParams.getAll('api_key')],
    ['https://api.themoviedb.org/3/discover/movie', '2', ['SEGREDO']]);
});

test('caminhoPermitido aceita pessoas, só pelo id', () => {
  assert.equal(caminhoPermitido('/person/6384'), true);
  for (const c of ['/person/abc', '/person/6384/images', '/person/popular']) assert.equal(caminhoPermitido(c), false, c);
});
