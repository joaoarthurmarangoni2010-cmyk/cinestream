import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  urlImagem, formatarNota, formatarDuracao, agruparProvedores, semRepetidos, formatarTemporadas, situacaoSerie,
} from '../js/formatar.js';

test('formatarDuracao', () => assert.deepStrictEqual(
  [formatarDuracao(135), formatarDuracao(120), formatarDuracao(45), formatarDuracao(0), formatarDuracao(null)],
  ['2h 15min', '2h', '45min', '', '']));

test('agruparProvedores ordem e vazios', () => assert.deepStrictEqual(
  agruparProvedores({ buy: [{ provider_id: 2 }], flatrate: [{ provider_id: 8 }], rent: [] }),
  [{ titulo: 'Assinatura', provedores: [{ provider_id: 8 }] }, { titulo: 'Comprar', provedores: [{ provider_id: 2 }] }]));

test('agruparProvedores sem dados BR', () => assert.deepStrictEqual(agruparProvedores(undefined), []));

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

test('semRepetidos tira já mostrados e repetidos da própria lista', () => {
  const vistos = new Set([1]);
  assert.deepStrictEqual(semRepetidos([{ id: 1 }, { id: 2 }, { id: 2 }, { id: 3 }], vistos).map((f) => f.id), [2, 3]);
  assert.deepStrictEqual([...vistos].sort(), [1, 2, 3]);
});

test('formatarTemporadas', () => assert.deepStrictEqual(
  [formatarTemporadas(2, 18), formatarTemporadas(1, 1), formatarTemporadas(3, undefined), formatarTemporadas(0, 0), formatarTemporadas()],
  ['2 temporadas · 18 episódios', '1 temporada · 1 episódio', '3 temporadas', '', '']));

test('situacaoSerie', () => assert.deepStrictEqual(
  ['Returning Series', 'Ended', 'Canceled', 'In Production', 'Pilot', undefined].map((s) => situacaoSerie(s)),
  ['Em andamento', 'Finalizada', 'Cancelada', 'Em produção', '', '']));
