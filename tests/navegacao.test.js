import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinoSeguro, armazenamentoFunciona, traduzirErroLogin, configuracaoPreenchida, validarNovaSenha, lerRetornoDoEmail } from '../js/navegacao.js';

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

test('validarNovaSenha', () => assert.deepStrictEqual(
  [validarNovaSenha('1234567', '1234567'), validarNovaSenha('12345678', '12345679'), validarNovaSenha('12345678', '12345678')],
  ['A senha precisa ter pelo menos 8 caracteres.', 'As senhas não são iguais.', '']));

test('traduzirErroLogin: muitos pedidos', () => assert.equal(
  traduzirErroLogin({ status: 429, code: 'over_email_send_rate_limit' }),
  'Muitos pedidos seguidos. Espere alguns minutos e tente de novo.'));

test('lerRetornoDoEmail: link de recuperação válido', () => assert.deepStrictEqual(
  lerRetornoDoEmail('#access_token=a&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery', ''),
  { recuperacao: true, erro: false }));

test('lerRetornoDoEmail: link vencido ou já usado (no # ou no ?)', () => {
  assert.deepStrictEqual(lerRetornoDoEmail('#error=access_denied&error_code=otp_expired&error_description=x', ''), { recuperacao: false, erro: true });
  assert.deepStrictEqual(lerRetornoDoEmail('', '?error=access_denied&error_code=otp_expired'), { recuperacao: false, erro: true });
});

test('lerRetornoDoEmail: nada de e-mail, ou outro tipo de link', () => {
  assert.deepStrictEqual(lerRetornoDoEmail('', ''), { recuperacao: false, erro: false });
  assert.deepStrictEqual(lerRetornoDoEmail('#access_token=a&type=signup', '?v=1'), { recuperacao: false, erro: false });
});
