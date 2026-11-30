import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tipoValido, normalizar, linkDetalhes } from '../js/tipos.js';

test('tipoValido', () => assert.deepStrictEqual(
  [tipoValido('serie'), tipoValido('filme'), tipoValido('x'), tipoValido(undefined)],
  ['serie', 'filme', 'filme', 'filme']));

test('normalizar série', () => assert.deepStrictEqual(
  normalizar({ id: 1, name: 'Dark', first_air_date: '2017-12-01' }, 'serie'),
  { id: 1, name: 'Dark', first_air_date: '2017-12-01', tipo: 'serie', title: 'Dark', release_date: '2017-12-01' }));

test('normalizar filme mantém campos', () => assert.deepStrictEqual(
  normalizar({ id: 2, title: 'Duna', release_date: '2021-10-21' }, 'filme'),
  { id: 2, title: 'Duna', release_date: '2021-10-21', tipo: 'filme' }));

test('linkDetalhes', () => assert.deepStrictEqual(
  [linkDetalhes({ id: 1, tipo: 'serie' }), linkDetalhes({ id: 2, tipo: 'filme' }), linkDetalhes({ id: 3 })],
  ['serie.html?id=1', 'filme.html?id=2', 'filme.html?id=3']));
