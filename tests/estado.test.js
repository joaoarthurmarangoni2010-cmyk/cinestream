import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADO_PADRAO, lerEstado, estadoParaQuery, parametrosDiscover, manterServicos } from '../js/estado.js';

test('lerEstado vazio = padrão', () => assert.deepStrictEqual(lerEstado(''), ESTADO_PADRAO));

test('lerEstado completo', () => assert.deepStrictEqual(
  lerEstado('?servicos=8%7C119&genero=28&ordem=recentes'),
  { servicos: [8, 119], genero: 28, ordem: 'recentes', busca: '' }));

test('lerEstado ignora lixo', () => assert.deepStrictEqual(
  lerEstado('?servicos=abc|8&ordem=xyz&genero='),
  { servicos: [8], genero: null, ordem: 'popularidade', busca: '' }));

test('ida e volta preserva busca com acento e &', () => {
  const e = { ...ESTADO_PADRAO, servicos: [8], busca: 'amor & ódio' };
  assert.deepStrictEqual(lerEstado(estadoParaQuery(e)), e);
});

test('estadoParaQuery omite padrão', () => assert.deepStrictEqual(estadoParaQuery(ESTADO_PADRAO), ''));

test('parametrosDiscover padrão', () => assert.deepStrictEqual(
  parametrosDiscover(ESTADO_PADRAO, '2026-11-30'),
  { watch_region: 'BR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc' }));

test('parametrosDiscover recentes com filtros', () => assert.deepStrictEqual(
  parametrosDiscover({ servicos: [8, 119], genero: 28, ordem: 'recentes', busca: '' }, '2026-11-30'),
  {
    watch_region: 'BR', with_watch_monetization_types: 'flatrate', with_watch_providers: '8|119', with_genres: 28,
    sort_by: 'primary_release_date.desc', 'primary_release_date.lte': '2026-11-30', 'vote_count.gte': 10,
  }));

test('parametrosDiscover avaliacao exige 100 votos', () =>
  assert.deepStrictEqual(parametrosDiscover({ ...ESTADO_PADRAO, ordem: 'avaliacao' }, '2026-11-30')['vote_count.gte'], 100));

test('lerEstado apara a busca', () => assert.deepStrictEqual(lerEstado('?busca=%20%20').busca, ''));

test('manterServicos tira ids desconhecidos e mantém o resto', () => assert.deepStrictEqual(
  manterServicos({ servicos: [8, 999], genero: 28, ordem: 'recentes', busca: 'x' }, [8, 119]),
  { servicos: [8], genero: 28, ordem: 'recentes', busca: 'x' }));
