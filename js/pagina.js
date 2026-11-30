// Começo comum de todas as páginas do app (menos login.html):
// exige login e coloca no cabeçalho o e-mail da pessoa e o botão "Sair".
import { usuarioAtual, sair, irParaLogin } from './conta.js';
import { carregarFavoritos } from './favoritos-conta.js';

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

  // Favoritos da conta, para os corações já nascerem certos. Se falhar
  // (internet), o resto da página funciona e os corações ficam desligados.
  try {
    await carregarFavoritos();
  } catch (erro) {
    console.error(erro);
  }
  return usuario;
}
