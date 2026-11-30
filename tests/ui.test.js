import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroTMDB } from '../js/api.js';
import { mensagemDeErro } from '../js/ui.js';

const TEXTO_CHAVE = 'Chave da API não configurada ou inválida. Copie js/config.example.js para js/config.js e cole sua chave do TMDB.';

test('mensagemDeErro sem chave e chave inválida', () => {
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('sem-chave')), TEXTO_CHAVE);
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('chave-invalida')), TEXTO_CHAVE);
});

test('mensagemDeErro rede', () =>
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('rede')), 'Não foi possível conectar ao TMDB. Verifique sua internet.'));

test('mensagemDeErro outros', () => {
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('api')), 'Algo deu errado ao buscar os filmes.');
  assert.deepStrictEqual(mensagemDeErro(new TypeError('x')), 'Algo deu errado ao buscar os filmes.');
});
