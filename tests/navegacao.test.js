import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinoSeguro, armazenamentoFunciona, traduzirErroLogin, configuracaoPreenchida } from '../js/navegacao.js';

test('destinoSeguro só aceita páginas do próprio site', () => assert.deepStrictEqual(
  ['index.html?tipo=serie', 'serie.html?id=1', 'favoritos.html', 'https://evil.com', '//evil.com',
    'javascript:alert(1)', 'login.html', '', null].map((v) => destinoSeguro(v)),
  ['index.html?tipo=serie', 'serie.html?id=1', 'favoritos.html', 'index.html', 'index.html',
    'index.html', 'index.html', 'index.html', 'index.html']));

test('armazenamentoFunciona', () => {
  assert.equal(armazenamentoFunciona({ setItem() {}, removeItem() {} }), true);
  assert.equal(armazenamentoFunciona({ setItem() { throw new Error('bloqueado'); }, removeItem() {} }), false);
  assert.equal(armazenamentoFunciona(null), false);
});

test('traduzirErroLogin', () => assert.deepStrictEqual(
  [{ code: 'invalid_credentials' }, { code: 'user_already_exists' }, { message: 'User already registered' },
    { code: 'weak_password' }, new TypeError('Failed to fetch'), {}].map((e) => traduzirErroLogin(e)),
  ['E-mail ou senha incorretos.', 'Este e-mail já tem conta.', 'Este e-mail já tem conta.',
    'A senha precisa ter pelo menos 8 caracteres.', 'Não foi possível conectar. Verifique sua internet.',
    'Não foi possível entrar. Tente de novo.']));

test('configuracaoPreenchida', () => {
  assert.equal(configuracaoPreenchida('COLE_A_URL_DO_PROJETO', 'COLE_A_CHAVE_PUBLICA'), false);
  assert.equal(configuracaoPreenchida('https://abc.supabase.co', 'COLE_A_CHAVE_PUBLICA'), false);
  assert.equal(configuracaoPreenchida('', 'x'), false);
  assert.equal(configuracaoPreenchida('https://abc.supabase.co', 'sb_publishable_123'), true);
});
