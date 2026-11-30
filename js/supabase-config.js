// Endereço do projeto no Supabase e a chave PÚBLICA dele.
// Estes dois valores podem (e precisam) ser publicados: o site usa para falar
// com o Supabase. Quem protege os dados são as regras do banco (RLS) e o login.
// A chave do TMDB NÃO fica aqui: ela mora nos "secrets" do Supabase.
//
// Onde achar: painel do Supabase → Project Settings → API Keys.
// A chave pública pode se chamar "publishable key" (sb_publishable_...) ou "anon key".
export const SUPABASE_URL = 'COLE_A_URL_DO_PROJETO';
export const SUPABASE_CHAVE_PUBLICA = 'COLE_A_CHAVE_PUBLICA';
