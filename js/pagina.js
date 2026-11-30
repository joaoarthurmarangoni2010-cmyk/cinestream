// Começo comum de todas as páginas do app (menos login.html):
// exige login e coloca no cabeçalho o e-mail da pessoa e o botão "Sair".
import { usuarioAtual, sair, irParaLogin } from './conta.js';

export async function iniciarPagina() {
  const usuario = await usuarioAtual();
  if (!usuario) {
    irParaLogin();
    // Nunca termina: a página está indo embora, nada mais deve rodar.
    return new Promise(() => {});
  }

  const espaco = document.querySelector('.conta-cabecalho');
  if (espaco) {
    const email = document.createElement('span');
    email.className = 'usuario';
    email.textContent = usuario.email;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'sair';
    botao.textContent = 'Sair';
    botao.addEventListener('click', async () => {
      botao.disabled = true;
      await sair();
      location.replace('login.html');
    });
    espaco.replaceChildren(email, botao);
  }
  return usuario;
}
