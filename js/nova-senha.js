// Página aberta pelo link do e-mail "Esqueci minha senha" (nova-senha.html).
// A biblioteca do Supabase lê o link sozinha e cria uma sessão temporária;
// com ela, a pessoa grava a senha nova e já entra no site.
import { temSessaoDeRecuperacao, definirNovaSenha, mensagemDeConta, retornoDoEmail } from './conta.js?v=202612010240';
import { validarNovaSenha, traduzirErroLogin } from './navegacao.js?v=202612010240';

const carregando = document.getElementById('carregando');
const form = document.getElementById('form-senha');
const caixaErro = document.getElementById('erro-senha');
const linkInvalido = document.getElementById('link-invalido');
const irLogin = document.getElementById('ir-login');
const botao = document.getElementById('botao-salvar');

function mostrarErro(texto) {
  caixaErro.textContent = texto;
  caixaErro.hidden = !texto;
}

function mostrarProblema(texto) {
  carregando.hidden = true;
  form.hidden = true;
  linkInvalido.textContent = texto;
  linkInvalido.hidden = false;
  irLogin.hidden = false;
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const senha = form.elements.senha.value;
  const problema = validarNovaSenha(senha, form.elements.confirmacao.value);
  if (problema) return mostrarErro(problema);

  botao.disabled = true;
  mostrarErro('');
  try {
    await definirNovaSenha(senha);
    location.replace('index.html'); // senha trocada: já está logado
  } catch (erro) {
    console.error(erro);
    // Ex.: a senha nova é igual à antiga, ou a sessão do link venceu.
    mostrarErro(erro.code === 'same_password'
      ? 'A senha nova precisa ser diferente da antiga.'
      : traduzirErroLogin(erro));
    botao.disabled = false;
  }
});

// Ao abrir: a pessoa veio pelo link do e-mail? O link ainda vale?
const retorno = retornoDoEmail();
try {
  if (retorno.erro) {
    mostrarProblema('Este link expirou ou já foi usado. Peça um novo na tela de login.');
  } else if (!retorno.recuperacao) {
    mostrarProblema('Esta página só funciona pelo link enviado por e-mail. Peça um na tela de login, em "Esqueci minha senha".');
  } else if (await temSessaoDeRecuperacao()) {
    carregando.hidden = true;
    form.hidden = false;
    form.elements.senha.focus();
  } else {
    mostrarProblema('Este link expirou ou já foi usado. Peça um novo na tela de login.');
  }
} catch (erro) {
  console.error(erro);
  mostrarProblema(mensagemDeConta(erro));
}
