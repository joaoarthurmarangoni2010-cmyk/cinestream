// Tela de login (login.html): entrar, criar conta ou pedir uma senha nova.
import {
  entrar, criarConta, usuarioAtual, mensagemDeConta, pedirNovaSenha, desviarParaNovaSenha,
} from './conta.js?v=202612010234';
import { destinoSeguro, armazenamentoFunciona, traduzirErroLogin } from './navegacao.js?v=202612010234';
import { lerFavoritosLocais, marcarComoMigrado } from './favoritos.js?v=202612010234';
import { importarFavoritos } from './favoritos-conta.js?v=202612010234';

const form = document.getElementById('form-login');
const abaEntrar = document.getElementById('aba-entrar');
const abaCriar = document.getElementById('aba-criar');
const botaoEnviar = document.getElementById('botao-enviar');
const caixaErro = document.getElementById('erro-login');
const campoSenha = form.elements.senha;
const caixaAviso = document.getElementById('aviso-login');
const botaoEsqueci = document.getElementById('esqueci');
const abas = document.querySelector('.abas-login');

// Para onde voltar depois de entrar (só páginas do próprio site).
const destino = destinoSeguro(new URLSearchParams(location.search).get('voltar'));
let modo = 'entrar'; // 'entrar' | 'criar' | 'recuperar'

function mostrarErro(texto) {
  caixaErro.textContent = texto;
  caixaErro.hidden = !texto;
}

function mostrarAviso(texto) {
  caixaAviso.textContent = texto;
  caixaAviso.hidden = !texto;
}

const TEXTO_BOTAO = { entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Enviar link' };

function escolherModo(novo) {
  modo = novo;
  const recuperando = modo === 'recuperar';
  abaEntrar.setAttribute('aria-selected', String(modo === 'entrar'));
  abaCriar.setAttribute('aria-selected', String(modo === 'criar'));
  abas.hidden = recuperando;
  // Para pedir uma senha nova, só o e-mail importa.
  campoSenha.closest('label').hidden = recuperando;
  botaoEnviar.textContent = TEXTO_BOTAO[modo];
  botaoEsqueci.textContent = recuperando ? '← Voltar para entrar' : 'Esqueci minha senha';
  campoSenha.autocomplete = modo === 'entrar' ? 'current-password' : 'new-password';
  mostrarErro('');
  mostrarAviso('');
}
abaEntrar.addEventListener('click', () => escolherModo('entrar'));
abaCriar.addEventListener('click', () => escolherModo('criar'));
botaoEsqueci.addEventListener('click', () => escolherModo(modo === 'recuperar' ? 'entrar' : 'recuperar'));

// A mesma mensagem para qualquer e-mail: assim ninguém descobre quais e-mails têm conta.
const TEXTO_LINK_ENVIADO = 'Se esse e-mail tiver conta, enviamos um link para criar uma senha nova. '
  + 'Confira também a caixa de spam. No momento, só o administrador do site recebe esse e-mail.';

// Depois de entrar: se este navegador tem favoritos de antes das contas,
// pergunta se a pessoa quer levá-los para a conta. (Perguntamos em vez de
// importar sozinho: assim uma conta de teste não "rouba" os favoritos de outra.)
async function aposEntrar() {
  const { favoritos } = lerFavoritosLocais();
  if (favoritos.length === 0) {
    location.replace(destino);
    return;
  }
  form.hidden = true;
  document.querySelector('.abas-login').hidden = true;
  const painel = document.getElementById('migracao');
  const n = favoritos.length;
  document.getElementById('texto-migracao').textContent =
    `Importar ${n} ${n === 1 ? 'favorito salvo' : 'favoritos salvos'} neste navegador para esta conta?`;
  painel.hidden = false;

  const importar = document.getElementById('importar');
  importar.addEventListener('click', async () => {
    importar.disabled = true;
    try {
      await importarFavoritos(favoritos);
      marcarComoMigrado(localStorage, new Date().toISOString());
      location.replace(destino);
    } catch (erro) {
      console.error(erro);
      importar.disabled = false;
      document.getElementById('texto-migracao').textContent =
        'Não foi possível importar agora. Tente de novo, ou clique em "Agora não".';
    }
  });
  // "Agora não": nada muda, e a pergunta volta no próximo login.
  document.getElementById('agora-nao').addEventListener('click', () => location.replace(destino));
}

async function enviarLinkDeSenha(email) {
  botaoEnviar.disabled = true;
  mostrarErro('');
  mostrarAviso('');
  try {
    await pedirNovaSenha(email);
    mostrarAviso(TEXTO_LINK_ENVIADO);
  } catch (erro) {
    console.error(erro);
    mostrarErro(erro.name === 'ErroConta' ? mensagemDeConta(erro) : traduzirErroLogin(erro));
  } finally {
    botaoEnviar.disabled = false;
  }
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const email = form.elements.email.value.trim();
  const senha = campoSenha.value;
  if (!email) return mostrarErro('Digite seu e-mail.');
  if (modo === 'recuperar') return enviarLinkDeSenha(email);
  if (senha.length < 8) return mostrarErro('A senha precisa ter pelo menos 8 caracteres.');

  botaoEnviar.disabled = true;
  mostrarErro('');
  try {
    if (modo === 'entrar') await entrar(email, senha);
    else await criarConta(email, senha);
    await aposEntrar();
  } catch (erro) {
    console.error(erro);
    if (erro.name === 'ErroConta') mostrarErro(mensagemDeConta(erro));
    else if (erro.message === 'confirmacao-de-email-ligada') {
      mostrarErro('Conta criada, mas o Supabase está pedindo confirmação por e-mail (desligue "Confirm email" no painel).');
    } else mostrarErro(traduzirErroLogin(erro));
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
} else if (!desviarParaNovaSenha()) { // link do e-mail de senha? vai para nova-senha.html
  try {
    if (await usuarioAtual()) location.replace(destino); // já está logado
  } catch (erro) {
    console.error(erro);
    mostrarErro(mensagemDeConta(erro));
    botaoEnviar.disabled = true;
  }
}
