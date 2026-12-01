import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escolherTrailer, resumirEquipe, elencoPrincipal, iniciais } from '../js/creditos.js';

const v = (key, extra) => ({ key, site: 'YouTube', type: 'Trailer', iso_639_1: 'en', iso_3166_1: 'US', official: false, ...extra });

test('escolherTrailer prefere pt-BR oficial', () => assert.equal(escolherTrailer([
  v('en1', { official: true }), v('pt-pt', { iso_639_1: 'pt', iso_3166_1: 'PT', official: true }),
  v('br', { iso_639_1: 'pt', iso_3166_1: 'BR' }), v('br-of', { iso_639_1: 'pt', iso_3166_1: 'BR', official: true }),
]), 'br-of'));

test('escolherTrailer: pt de Portugal antes de inglês', () =>
  assert.equal(escolherTrailer([v('en1', { official: true }), v('pt-pt', { iso_639_1: 'pt', iso_3166_1: 'PT' })]), 'pt-pt'));

test('escolherTrailer: Trailer antes de Teaser, só YouTube', () => assert.equal(escolherTrailer([
  v('teaser-br', { type: 'Teaser', iso_639_1: 'pt', iso_3166_1: 'BR' }), v('vimeo', { site: 'Vimeo' }), v('en'),
]), 'en'));

test('escolherTrailer: só teaser ainda serve', () => assert.equal(escolherTrailer([v('t', { type: 'Teaser' })]), 't'));

test('escolherTrailer: nada', () => assert.deepStrictEqual(
  [escolherTrailer([]), escolherTrailer(undefined), escolherTrailer([v('x', { type: 'Clip' })])], [null, null, null]));

test('resumirEquipe filme', () => assert.deepStrictEqual(resumirEquipe({
  tipo: 'filme',
  credits: { crew: [
    { name: 'Lana', job: 'Director' }, { name: 'Lilly', job: 'Director' }, { name: 'Lana', job: 'Screenplay' },
    { name: 'Joel', job: 'Producer' }, { name: 'A', job: 'Producer' }, { name: 'B', job: 'Producer' }, { name: 'C', job: 'Producer' },
    { name: 'Exec', job: 'Executive Producer' }, { name: 'Lana', job: 'Writer' },
  ] },
  production_companies: [{ name: 'Warner', logo_path: '/w.png' }, { name: 'Village', logo_path: null }],
}), [
  { rotulo: 'Direção', nomes: ['Lana', 'Lilly'] },
  { rotulo: 'Roteiro', nomes: ['Lana'] },
  { rotulo: 'Produção', nomes: ['Joel', 'A', 'B'] },
  { rotulo: 'Produtoras', nomes: ['Warner', 'Village'], logos: [{ nome: 'Warner', logo_path: '/w.png' }, { nome: 'Village', logo_path: null }] },
]));

test('resumirEquipe série: criação e produtor executivo, grupos vazios somem', () => assert.deepStrictEqual(resumirEquipe({
  tipo: 'serie', created_by: [{ name: 'Vince' }], credits: { crew: [{ name: 'Exec', job: 'Executive Producer' }] }, production_companies: [],
}), [{ rotulo: 'Criação', nomes: ['Vince'] }, { rotulo: 'Produção', nomes: ['Exec'] }]));

test('resumirEquipe sem dados', () => assert.deepStrictEqual(resumirEquipe({ tipo: 'filme' }), []));

test('elencoPrincipal limita a 10 e renomeia campos', () => {
  const cast = Array.from({ length: 12 }, (_, i) => ({ id: 100 + i, name: `Ator ${i}`, character: `P${i}`, profile_path: i ? `/f${i}.jpg` : null }));
  const r = elencoPrincipal({ credits: { cast } });
  assert.deepStrictEqual([r.length, r[0], r[9].nome], [10, { id: 100, nome: 'Ator 0', personagem: 'P0', foto_path: null }, 'Ator 9']);
  assert.deepStrictEqual(elencoPrincipal({}), []);
});

test('iniciais', () => assert.deepStrictEqual(
  ['Keanu Reeves', 'Zendaya', '', 'ana maria braga'].map((n) => iniciais(n)), ['KR', 'Z', '?', 'AM']));
