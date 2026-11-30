import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAVE, lerFavoritos, ehFavorito, alternarFavorito, situacaoStreaming, emParalelo, favoritosDisponiveis,
} from '../js/favoritos.js';

// Um "localStorage" de mentira, para testar sem navegador.
function novo() {
  return {
    dados: new Map(),
    getItem(k) { return this.dados.has(k) ? this.dados.get(k) : null; },
    setItem(k, v) { this.dados.set(k, String(v)); },
  };
}

const filme = (id, extra = {}) => ({ id, title: `F${id}`, poster_path: '/p.jpg', vote_average: 7, vote_count: 10, ...extra });

test('lerFavoritos vazio', () => assert.deepStrictEqual(lerFavoritos(novo()), { favoritos: [], corrompido: false }));

test('alternarFavorito adiciona e remove', () => {
  const a = novo();
  assert.equal(alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a), true);
  assert.equal(ehFavorito('filme', 1, a), true);
  assert.equal(alternarFavorito(filme(1), '2026-11-30T11:00:00Z', a), false);
  assert.equal(ehFavorito('filme', 1, a), false);
});

test('item guardado tem só os campos do formato', () => {
  const a = novo();
  alternarFavorito(filme(1, { overview: 'x', genre_ids: [1] }), '2026-11-30T10:00:00Z', a);
  assert.deepStrictEqual(lerFavoritos(a).favoritos, [{
    tipo: 'filme', id: 1, title: 'F1', poster_path: '/p.jpg', vote_average: 7, vote_count: 10, adicionadoEm: '2026-11-30T10:00:00Z',
  }]);
});

test('lerFavoritos ordena do mais novo', () => {
  const a = novo();
  alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a);
  alternarFavorito(filme(2), '2026-11-30T12:00:00Z', a);
  assert.deepStrictEqual(lerFavoritos(a).favoritos.map((f) => f.id), [2, 1]);
});

test('item com problema é ignorado sozinho', () => {
  const a = novo();
  a.setItem(CHAVE, JSON.stringify([{ id: 'x', title: 'ruim' }, { tipo: 'filme', id: 2, title: 'F2', adicionadoEm: '2026-11-30T10:00:00Z' }]));
  const r = lerFavoritos(a);
  assert.deepStrictEqual([r.favoritos.map((f) => f.id), r.corrompido], [[2], false]);
});

test('JSON quebrado: lista vazia, corrompido, backup antes de gravar', () => {
  const a = novo();
  a.setItem(CHAVE, '{quebrado');
  assert.deepStrictEqual(lerFavoritos(a), { favoritos: [], corrompido: true });
  alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a);
  assert.equal(a.getItem(CHAVE + ':backup:2026-11-30T10:00:00Z'), '{quebrado');
  assert.equal(ehFavorito('filme', 1, a), true);
});

test('segundo dado quebrado ganha outro backup, sem apagar o primeiro', () => {
  const a = novo();
  a.setItem(CHAVE, '{um');
  alternarFavorito(filme(1), '2026-11-30T10:00:00Z', a);
  a.setItem(CHAVE, '{dois');
  alternarFavorito(filme(2), '2026-12-01T10:00:00Z', a);
  assert.deepStrictEqual(
    [a.getItem(CHAVE + ':backup:2026-11-30T10:00:00Z'), a.getItem(CHAVE + ':backup:2026-12-01T10:00:00Z')],
    ['{um', '{dois']);
});

test('sem armazenamento (navegador bloqueou): lista vazia e indisponível', () => {
  assert.deepStrictEqual(lerFavoritos(null), { favoritos: [], corrompido: false });
  assert.equal(ehFavorito('filme', 1, null), false);
  assert.equal(favoritosDisponiveis(null), false);
  assert.equal(favoritosDisponiveis(novo()), true);
});

test('situacaoStreaming só conta assinatura', () => {
  assert.deepStrictEqual(situacaoStreaming(undefined), { disponivel: false, provedores: [] });
  assert.deepStrictEqual(situacaoStreaming({ rent: [{ provider_id: 2 }] }), { disponivel: false, provedores: [] });
  assert.deepStrictEqual(situacaoStreaming({ flatrate: [{ provider_id: 8 }] }), { disponivel: true, provedores: [{ provider_id: 8 }] });
});

test('emParalelo respeita o limite e a ordem', async () => {
  let ativos = 0;
  let maximo = 0;
  const r = await emParalelo([30, 10, 20, 5, 15, 1, 8], 3, async (ms) => {
    ativos++;
    maximo = Math.max(maximo, ativos);
    await new Promise((ok) => setTimeout(ok, ms));
    ativos--;
    return ms * 2;
  });
  assert.deepStrictEqual([r, maximo <= 3], [[60, 20, 40, 10, 30, 2, 16], true]);
});

test('filme e série com o mesmo id são favoritos diferentes', () => {
  const a = novo();
  alternarFavorito({ ...filme(7), tipo: 'serie' }, '2026-11-30T10:00:00Z', a);
  assert.deepStrictEqual([ehFavorito('serie', 7, a), ehFavorito('filme', 7, a)], [true, false]);
  alternarFavorito(filme(7), '2026-11-30T11:00:00Z', a);
  assert.deepStrictEqual(lerFavoritos(a).favoritos.map((f) => `${f.tipo}:${f.id}`), ['filme:7', 'serie:7']);
});

test('item antigo sem tipo é lido como filme', () => {
  const a = novo();
  a.setItem(CHAVE, JSON.stringify([{ id: 3, title: 'Velho', adicionadoEm: '2026-11-01T00:00:00Z' }]));
  assert.deepStrictEqual([lerFavoritos(a).favoritos[0].tipo, ehFavorito('filme', 3, a)], ['filme', true]);
});
