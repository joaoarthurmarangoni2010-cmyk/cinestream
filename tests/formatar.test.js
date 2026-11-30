import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlImagem, formatarNota } from '../js/formatar.js';

test('urlImagem monta URL', () =>
  assert.deepStrictEqual(urlImagem('/a.jpg', 'w342'), 'https://image.tmdb.org/t/p/w342/a.jpg'));

test('urlImagem sem caminho', () => {
  assert.deepStrictEqual(urlImagem(null, 'w342'), null);
  assert.deepStrictEqual(urlImagem('', 'w342'), null);
});

test('formatarNota uma casa', () => {
  assert.deepStrictEqual(formatarNota(7.834), '7.8');
  assert.deepStrictEqual(formatarNota(8), '8.0');
});

test('formatarNota ausente', () => {
  assert.deepStrictEqual(formatarNota(undefined), '–');
  assert.deepStrictEqual(formatarNota(0, 0), '–');
});
