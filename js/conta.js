// Login e sessão, usando o Supabase.
//
// A biblioteca do Supabase é baixada de um link (esm.sh), sem npm. Ela só é
// carregada na primeira vez que alguém precisa dela (import() dentro da função):
// assim os outros arquivos continuam podendo ser testados no Node.
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from './supabase-config.js?v=202612010240';
import { configuracaoPreenchida, lerRetornoDoEmail } from './navegacao.js?v=202612010240';

// Versão fixa: assim o site não muda sozinho quando sair uma versão nova da biblioteca.
const BIBLIOTECA = 'https://esm.sh/@supabase/supabase-js@2.120.0';
let cliente = null;

// Informações do link do e-mail "Esqueci minha senha", lidas assim que este
// arquivo carrega — ANTES de a biblioteca do Supabase apagá-las do endereço.
const RETORNO_DO_EMAIL = lerRetornoDoEmail(globalThis.location?.hash, globalThis.location?.search);

export function retornoDoEmail() {
  return RETORNO_DO_EMAIL;
}

// Se o link do e-mail abriu outra página (ex.: a tela inicial), leva para
// nova-senha.html mantendo as informações do link. Devolve true se desviou.
export function desviarParaNovaSenha() {
  if (!RETORNO_DO_EMAIL.recuperacao && !RETORNO_DO_EMAIL.erro) return false;
  location.replace(`nova-senha.html${location.search}${location.hash}`);
  return true;
}

// Erro com código, para as páginas mostrarem a mensagem certa.
export class ErroConta extends Error {
  constructor(codigo) {
    super(codigo);
    this.name = 'ErroConta';
    this.codigo = codigo; // 'sem-configuracao' | 'sem-biblioteca'
  }
}

// O "cliente" é o objeto que conversa com o Supabase. Criamos um só e reaproveitamos.
export async function obterCliente() {
  if (cliente) return cliente;
  if (!configuracaoPreenchida(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA)) {
    throw new ErroConta('sem-configuracao'); // js/supabase-config.js ainda com "COLE_..."
  }
  let biblioteca;
  try {
    biblioteca = await import(BIBLIOTECA);
  } catch {
    throw new ErroConta('sem-biblioteca'); // sem internet, ou esm.sh fora do ar
  }
  cliente = biblioteca.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);
  return cliente;
}

// Texto para mostrar quando nem deu para falar com o Supabase.
export function mensagemDeConta(erro) {
  if (erro?.codigo === 'sem-configuracao') {
    return 'O site ainda não foi configurado: preencha js/supabase-config.js (veja o README).';
  }
  return 'Não foi possível carregar o login. Verifique sua internet e recarregue a página.';
}

// O "token" prova para o intermediário do TMDB que a pessoa está logada.
export async function tokenDeAcesso() {
  const supabase = await obterCliente();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

// Quem está logado (ou null). Lê o login guardado no navegador.
export async function usuarioAtual() {
  const supabase = await obterCliente();
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

// entrar/criarConta lançam o erro do Supabase; a tela de login traduz.
export async function entrar(email, senha) {
  const supabase = await obterCliente();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) throw error;
}

export async function criarConta(email, senha) {
  const supabase = await obterCliente();
  const { data, error } = await supabase.auth.signUp({ email, password: senha });
  if (error) throw error;
  // Com "Confirm email" desligado, a conta já vem com sessão. Se vier sem,
  // a confirmação de e-mail está ligada no painel.
  if (!data.session) throw new Error('confirmacao-de-email-ligada');
}

// "Esqueci minha senha": o Supabase manda um e-mail com um link para
// nova-senha.html (no mesmo endereço em que o site está aberto agora).
export async function pedirNovaSenha(email) {
  const supabase = await obterCliente();
  const redirectTo = new URL('nova-senha.html', location.href).href;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

// Quem abriu o link do e-mail ganha uma sessão temporária: com ela, dá para
// gravar a senha nova. A biblioteca lê o link sozinha ao iniciar.
// Só vale se a pessoa CHEGOU pelo link: estar logado não basta (senão quem
// estivesse logado poderia trocar a senha sem o e-mail).
export async function temSessaoDeRecuperacao() {
  if (!RETORNO_DO_EMAIL.recuperacao) return false;
  return (await usuarioAtual()) !== null;
}

export async function definirNovaSenha(senha) {
  const supabase = await obterCliente();
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) throw error;
}

// Sai só NESTE navegador ("local"): os outros aparelhos da pessoa continuam logados.
// Mesmo se a internet falhar, o login guardado aqui é apagado.
export async function sair() {
  const supabase = await obterCliente();
  await supabase.auth.signOut({ scope: 'local' });
}

// Manda para a tela de login, lembrando onde a pessoa estava.
export function irParaLogin() {
  const aqui = (location.pathname.split('/').pop() || 'index.html') + location.search;
  location.replace(`login.html?voltar=${encodeURIComponent(aqui)}`);
}

// O servidor disse que o login não vale mais (saiu em outro aparelho, conta
// apagada...). O navegador ainda acha que está logado — então APAGAMOS o login
// guardado antes de ir para a tela de login. Sem isso, a tela de login veria o
// login velho e mandaria de volta, e o site ficaria indo e voltando sem parar.
let saindo = false;
export async function loginInvalido() {
  if (saindo) return; // vários pedidos podem falhar juntos: basta uma vez
  saindo = true;
  try {
    await sair();
  } catch (erro) {
    console.error(erro);
  }
  irParaLogin();
}
