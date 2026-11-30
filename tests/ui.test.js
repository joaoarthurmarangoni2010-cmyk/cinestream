import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroTMDB } from '../js/api.js';
import { mensagemDeErro, veioDoApp, deveVoltarNoHistorico } from '../js/ui.js';

const TEXTO_CHAVE = 'Chave da API não configurada ou inválida. Copie js/config.example.js para js/config.js e cole sua chave do TMDB.';

test('mensagemDeErro sem chave e chave inválida', () => {
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('sem-chave')), TEXTO_CHAVE);
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('chave-invalida')), TEXTO_CHAVE);
});

test('mensagemDeErro rede', () =>
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('rede')), 'Não foi possível conectar ao TMDB. Verifique sua internet.'));

test('mensagemDeErro outros', () => {
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('api')), 'Algo deu errado ao falar com o TMDB.');
  assert.deepStrictEqual(mensagemDeErro(new TypeError('x')), 'Algo deu errado ao falar com o TMDB.');
});

test('veioDoApp só aceita páginas do próprio site', () => {
  assert.equal(veioDoApp('http://127.0.0.1:5500/index.html?genero=28', 'http://127.0.0.1:5500'), true);
  assert.equal(veioDoApp('https://google.com/', 'http://127.0.0.1:5500'), false);
  assert.equal(veioDoApp('', 'http://127.0.0.1:5500'), false);
  assert.equal(veioDoApp('http://127.0.0.1:55001/x', 'http://127.0.0.1:5500'), false);
});

test('deveVoltarNoHistorico exige histórico e origem no app', () => {
  const app = 'http://127.0.0.1:5500';
  assert.equal(deveVoltarNoHistorico(2, app + '/index.html', app), true);
  // aba nova aberta a partir da lista (Ctrl+clique): veio do app, mas não há para onde voltar
  assert.equal(deveVoltarNoHistorico(1, app + '/index.html', app), false);
  assert.equal(deveVoltarNoHistorico(3, 'https://google.com/', app), false);
});
