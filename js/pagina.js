// Começo comum de todas as páginas do app (menos login.html):
// exige login e coloca no cabeçalho o e-mail da pessoa e o botão "Sair".
import { usuarioAtual, sair, irParaLogin, mensagemDeConta, desviarParaNovaSenha } from './conta.js?v=202612010234';
import { carregarFavoritos } from './favoritos-conta.js?v=202612010234';

// Página parada com uma explicação (sem isso ela ficaria em branco).
function pararComMensagem(texto) {
  const aviso = document.createElement('p');
  aviso.className = 'mensagem';
  aviso.textContent = texto;
  document.querySelector('main')?.replaceChildren(aviso);
  return new Promise(() => {}); // nunca termina: nada mais deve rodar
}

export async function iniciarPagina() {
  // Chegou aqui pelo link do e-mail de senha? Vai para a página certa.
  if (desviarParaNovaSenha()) return new Promise(() => {});
  let usuario;
  try {
    usuario = await usuarioAtual();
  } catch (erro) {
    console.error(erro);
    return pararComMensagem(mensagemDeConta(erro));
  }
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
      try {
        await sair();
      } catch (erro) {
        console.error(erro);
      }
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
