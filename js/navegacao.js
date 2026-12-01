// Regras da tela de login que não mexem na página (testadas no Node).

// Para onde ir depois de entrar. Só aceitamos uma página do próprio site
// (ex.: "serie.html?id=1"). Qualquer outra coisa — outro site, "//evil.com",
// "javascript:..." — vira index.html. Sem isso, um link malicioso poderia usar
// a nossa tela de login como trampolim para outro site.
export function destinoSeguro(voltar) {
  if (typeof voltar !== 'string') return 'index.html';
  if (!/^[a-z]+\.html(\?.*)?$/.test(voltar)) return 'index.html';
  if (voltar.startsWith('login.html')) return 'index.html';
  return voltar;
}

// O navegador deixa guardar dados? O login do Supabase precisa disso para
// lembrar a sessão. (Se estiver bloqueado, a biblioteca não avisa: o login
// simplesmente "some" na página seguinte. Por isso testamos nós mesmos.)
export function armazenamentoFunciona(armazenamento) {
  try {
    armazenamento.setItem('cinestream:teste', '1');
    armazenamento.removeItem('cinestream:teste');
    return true;
  } catch {
    return false;
  }
}

// js/supabase-config.js já foi preenchido? (Os valores de exemplo começam com "COLE_".)
export function configuracaoPreenchida(url, chave) {
  return Boolean(url) && Boolean(chave) && !url.startsWith('COLE_') && !chave.startsWith('COLE_');
}

// O link do e-mail "Esqueci minha senha" volta para o site com informações no
// endereço: "#...&type=recovery" quando deu certo, ou "error_code=..." quando o
// link venceu/já foi usado. Lemos isso ANTES da biblioteca do Supabase, porque
// ela apaga essas informações do endereço ao processar o link.
export function lerRetornoDoEmail(hash, busca) {
  const doHash = new URLSearchParams((hash ?? '').replace(/^#/, ''));
  const daBusca = new URLSearchParams(busca ?? '');
  const erro = doHash.has('error_code') || doHash.has('error') || daBusca.has('error_code') || daBusca.has('error');
  const recuperacao = !erro && doHash.get('type') === 'recovery' && doHash.has('access_token');
  return { recuperacao, erro };
}

// Senha nova (tela "nova-senha.html"): '' se está tudo certo, ou o motivo.
export function validarNovaSenha(senha, confirmacao) {
  if (senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (senha !== confirmacao) return 'As senhas não são iguais.';
  return '';
}

// Mensagens de erro do Supabase, em português.
export function traduzirErroLogin(erro) {
  if (erro instanceof TypeError) return 'Não foi possível conectar. Verifique sua internet.';
  // O Supabase limita quantos e-mails/tentativas podem ser feitos por hora.
  if (erro?.status === 429) return 'Muitos pedidos seguidos. Espere alguns minutos e tente de novo.';
  const codigo = erro?.code;
  const mensagem = String(erro?.message ?? '').toLowerCase();
  if (codigo === 'invalid_credentials') return 'E-mail ou senha incorretos.';
  if (codigo === 'user_already_exists' || mensagem.includes('already registered')) return 'Este e-mail já tem conta.';
  if (codigo === 'weak_password') return 'A senha precisa ter pelo menos 8 caracteres.';
  return 'Não foi possível entrar. Tente de novo.';
}
