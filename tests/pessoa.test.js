import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seriesParaConferir, resumirBiografia } from '../js/pessoa.js';

const s = (id, extra) => ({ id, media_type: 'tv', name: `S${id}`, character: 'Neo', genre_ids: [18], popularity: id, ...extra });

test('seriesParaConferir: só séries, sem talk show, jornal ou "si mesmo", sem repetir, mais populares primeiro', () => {
  const cast = [
    s(1), s(5), s(5, { character: 'Outro papel' }),
    s(2, { genre_ids: [10767] }), s(3, { genre_ids: [10763] }),
    s(4, { character: 'Self' }), s(6, { character: 'Himself - Guest' }), s(7, { character: 'Herself' }),
    { id: 9, media_type: 'movie', title: 'Filme', popularity: 99 },
  ];
  assert.deepStrictEqual(seriesParaConferir({ cast }).map((x) => x.id), [5, 1]);
});

test('seriesParaConferir limita a 30 e aceita vazio', () => {
  const cast = Array.from({ length: 40 }, (_, i) => s(i + 1));
  assert.equal(seriesParaConferir({ cast }).length, 30);
  assert.deepStrictEqual(seriesParaConferir(undefined), []);
});

test('resumirBiografia', () => {
  assert.deepStrictEqual(resumirBiografia('curta', 400), { resumo: 'curta', cortada: false });
  const longa = 'palavra '.repeat(100).trim();
  const r = resumirBiografia(longa, 50);
  assert.equal(r.cortada, true);
  assert.ok(r.resumo.length <= 51 && r.resumo.endsWith('…'), r.resumo);
  assert.ok(!r.resumo.includes('palav…'), 'corta no fim de uma palavra');
  assert.deepStrictEqual(resumirBiografia('', 400), { resumo: '', cortada: false });
});
