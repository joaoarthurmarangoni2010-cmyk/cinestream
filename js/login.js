// Tela de login (login.html): entrar ou criar conta.
import { entrar, criarConta, usuarioAtual } from './conta.js';
import { destinoSeguro, armazenamentoFunciona, traduzirErroLogin } from './navegacao.js';

const form = document.getElementById('form-login');
const abaEntrar = document.getElementById('aba-entrar');
const abaCriar = document.getElementById('aba-criar');
const botaoEnviar = document.getElementById('botao-enviar');
const caixaErro = document.getElementById('erro-login');
const campoSenha = form.elements.senha;

// Para onde voltar depois de entrar (só páginas do próprio site).
const destino = destinoSeguro(new URLSearchParams(location.search).get('voltar'));
let modo = 'entrar'; // ou 'criar'

function mostrarErro(texto) {
  caixaErro.textContent = texto;
  caixaErro.hidden = !texto;
}

function escolherModo(novo) {
  modo = novo;
  abaEntrar.setAttribute('aria-selected', String(modo === 'entrar'));
  abaCriar.setAttribute('aria-selected', String(modo === 'criar'));
  botaoEnviar.textContent = modo === 'entrar' ? 'Entrar' : 'Criar conta';
  campoSenha.autocomplete = modo === 'entrar' ? 'current-password' : 'new-password';
  mostrarErro('');
}
abaEntrar.addEventListener('click', () => escolherModo('entrar'));
abaCriar.addEventListener('click', () => escolherModo('criar'));

// Depois de entrar. (A Task 4 acrescenta aqui a importação de favoritos antigos.)
async function aposEntrar() {
  location.replace(destino);
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const email = form.elements.email.value.trim();
  const senha = campoSenha.value;
  if (!email) return mostrarErro('Digite seu e-mail.');
  if (senha.length < 8) return mostrarErro('A senha precisa ter pelo menos 8 caracteres.');

  botaoEnviar.disabled = true;
  mostrarErro('');
  try {
    if (modo === 'entrar') await entrar(email, senha);
    else await criarConta(email, senha);
    await aposEntrar();
  } catch (erro) {
    console.error(erro);
    mostrarErro(erro.message === 'confirmacao-de-email-ligada'
      ? 'Conta criada, mas o Supabase está pedindo confirmação por e-mail (desligue "Confirm email" no painel).'
      : traduzirErroLogin(erro));
  } finally {
    botaoEnviar.disabled = false;
  }
});

// Ao abrir a tela. (Só de acessar localStorage alguns navegadores já dão erro
// quando ele está bloqueado — por isso o try.)
let armazenamento = null;
try { armazenamento = globalThis.localStorage ?? null; } catch { /* bloqueado */ }
if (!armazenamentoFunciona(armazenamento)) {
  // Sem armazenamento, o login "some" na página seguinte. Melhor avisar já.
  mostrarErro('Seu navegador está bloqueando o armazenamento deste site; não é possível manter você conectado.');
  botaoEnviar.disabled = true;
} else if (await usuarioAtual()) {
  location.replace(destino); // já está logado
}
