// Tela de login (login.html): entrar ou criar conta.
import { entrar, criarConta, usuarioAtual, mensagemDeConta } from './conta.js';
import { destinoSeguro, armazenamentoFunciona, traduzirErroLogin } from './navegacao.js';
import { lerFavoritosLocais, marcarComoMigrado } from './favoritos.js';
import { importarFavoritos } from './favoritos-conta.js';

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
} else {
  try {
    if (await usuarioAtual()) location.replace(destino); // já está logado
  } catch (erro) {
    console.error(erro);
    mostrarErro(mensagemDeConta(erro));
    botaoEnviar.disabled = true;
  }
}
