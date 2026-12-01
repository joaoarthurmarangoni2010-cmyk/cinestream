import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAVE, lerFavoritosLocais, marcarComoMigrado, paraLinhaDoBanco, daLinhaDoBanco, chaveFavorito, erroDeAutorizacao, jaExistia,
  situacaoStreaming, emParalelo,
} from '../js/favoritos.js';

// Um "localStorage" de mentira, para testar sem navegador.
function novo() {
  return {
    dados: new Map(),
    getItem(k) { return this.dados.has(k) ? this.dados.get(k) : null; },
    setItem(k, v) { this.dados.set(k, String(v)); },
    removeItem(k) { this.dados.delete(k); },
  };
}

// Guarda uma lista no formato antigo (de antes das contas).
function comItens(itens) {
  const a = novo();
  a.setItem(CHAVE, JSON.stringify(itens));
  return a;
}

test('lerFavoritosLocais vazio', () =>
  assert.deepStrictEqual(lerFavoritosLocais(novo()), { favoritos: [], corrompido: false }));

test('lerFavoritosLocais ordena do mais novo', () => {
  const a = comItens([
    { tipo: 'filme', id: 1, title: 'F1', adicionadoEm: '2026-11-30T10:00:00Z' },
    { tipo: 'filme', id: 2, title: 'F2', adicionadoEm: '2026-11-30T12:00:00Z' },
  ]);
  assert.deepStrictEqual(lerFavoritosLocais(a).favoritos.map((f) => f.id), [2, 1]);
});

test('item com problema é ignorado sozinho', () => {
  const a = comItens([{ id: 'x', title: 'ruim' }, { tipo: 'filme', id: 2, title: 'F2', adicionadoEm: '2026-11-30T10:00:00Z' }]);
  const r = lerFavoritosLocais(a);
  assert.deepStrictEqual([r.favoritos.map((f) => f.id), r.corrompido], [[2], false]);
});

test('JSON quebrado: lista vazia e corrompido', () => {
  const a = novo();
  a.setItem(CHAVE, '{quebrado');
  assert.deepStrictEqual(lerFavoritosLocais(a), { favoritos: [], corrompido: true });
});

test('sem armazenamento (navegador bloqueou): lista vazia', () =>
  assert.deepStrictEqual(lerFavoritosLocais(null), { favoritos: [], corrompido: false }));

test('item antigo sem tipo é lido como filme', () => {
  const a = comItens([{ id: 3, title: 'Velho', adicionadoEm: '2026-11-01T00:00:00Z' }]);
  assert.deepStrictEqual(lerFavoritosLocais(a).favoritos[0].tipo, 'filme');
});

test('marcarComoMigrado renomeia a chave', () => {
  const a = novo();
  a.setItem(CHAVE, '[1]');
  marcarComoMigrado(a, '2026-12-01T00:00:00Z');
  assert.deepStrictEqual([a.getItem(CHAVE), a.getItem(CHAVE + ':migrado:2026-12-01T00:00:00Z')], [null, '[1]']);
});

test('paraLinhaDoBanco e daLinhaDoBanco', () => {
  const item = { tipo: 'serie', id: 1396, title: 'Breaking Bad', poster_path: '/p.jpg', vote_average: 8.9, vote_count: 10, adicionadoEm: 'x', overview: 'não vai' };
  assert.deepStrictEqual(paraLinhaDoBanco(item),
    { tipo: 'serie', tmdb_id: 1396, title: 'Breaking Bad', poster_path: '/p.jpg', vote_average: 8.9, vote_count: 10 });
  assert.deepStrictEqual(daLinhaDoBanco({ ...paraLinhaDoBanco(item), user_id: 'u', adicionado_em: '2026-12-01T00:00:00Z' }),
    { tipo: 'serie', id: 1396, title: 'Breaking Bad', poster_path: '/p.jpg', vote_average: 8.9, vote_count: 10, adicionadoEm: '2026-12-01T00:00:00Z' });
});

test('chaveFavorito separa filme e série com o mesmo id', () =>
  assert.deepStrictEqual([chaveFavorito('serie', 7), chaveFavorito('filme', 7), chaveFavorito(undefined, 7)],
    ['serie:7', 'filme:7', 'filme:7']));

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

test('erroDeAutorizacao reconhece login vencido ou sem permissão', () => assert.deepStrictEqual(
  [{ code: '42501' }, { code: 'PGRST301' }, { code: 'PGRST303' }, { code: '23505' }, { message: 'Failed to fetch' }, null]
    .map((e) => erroDeAutorizacao(e)),
  [true, true, true, false, false, false]));

test('jaExistia reconhece "esse favorito já existe" (outra aba favoritou antes)', () =>
  assert.deepStrictEqual([jaExistia({ code: '23505' }), jaExistia({ code: '42501' }), jaExistia(null)], [true, false, false]));
