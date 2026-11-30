// Login e sessão, usando o Supabase.
//
// A biblioteca do Supabase é baixada de um link (esm.sh), sem npm. Ela só é
// carregada na primeira vez que alguém precisa dela (import() dentro da função):
// assim os outros arquivos continuam podendo ser testados no Node.
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from './supabase-config.js';

const BIBLIOTECA = 'https://esm.sh/@supabase/supabase-js@2';
let cliente = null;

// O "cliente" é o objeto que conversa com o Supabase. Criamos um só e reaproveitamos.
export async function obterCliente() {
  if (!cliente) {
    const { createClient } = await import(BIBLIOTECA);
    cliente = createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);
  }
  return cliente;
}

// O "token" prova para o intermediário do TMDB que a pessoa está logada.
export async function tokenDeAcesso() {
  const supabase = await obterCliente();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

// Quem está logado (ou null).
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

export async function sair() {
  const supabase = await obterCliente();
  await supabase.auth.signOut();
}

// Manda para a tela de login, lembrando onde a pessoa estava.
export function irParaLogin() {
  const aqui = (location.pathname.split('/').pop() || 'index.html') + location.search;
  location.replace(`login.html?voltar=${encodeURIComponent(aqui)}`);
}
