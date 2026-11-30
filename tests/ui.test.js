import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroTMDB } from '../js/api.js';
import { mensagemDeErro, erroDeSessao, veioDoApp, deveVoltarNoHistorico } from '../js/ui.js';

test('mensagemDeErro sessão expirada', () =>
  assert.deepStrictEqual(mensagemDeErro(new ErroTMDB('sem-sessao')), 'Sua sessão expirou. Entre de novo.'));

test('erroDeSessao', () => {
  assert.equal(erroDeSessao(new ErroTMDB('sem-sessao')), true);
  assert.equal(erroDeSessao(new ErroTMDB('rede')), false);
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
