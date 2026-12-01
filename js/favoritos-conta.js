// Favoritos guardados NA CONTA (tabela "favoritos" no Supabase).
//
// Para pintar os corações sem consultar o banco a cada cartão, guardamos em
// memória um conjunto com "tipo:id" de todos os favoritos (o "cache").
// Por segurança, o banco só deixa cada pessoa ver e mexer nas próprias linhas (RLS).
import { obterCliente, loginInvalido } from './conta.js?v=202612010225';
import { chaveFavorito, paraLinhaDoBanco, daLinhaDoBanco, erroDeAutorizacao, jaExistia } from './favoritos.js?v=202612010225';

let chaves = new Set();
let carregados = false;

// Se o banco recusou porque o login não vale mais, vai para a tela de login
// (em vez de falhar calado). Depois relança o erro para quem chamou.
function verificar(error) {
  if (!error) return;
  if (erroDeAutorizacao(error)) loginInvalido();
  throw error;
}

// Busca todos os favoritos da pessoa, do mais novo para o mais velho.
export async function carregarFavoritos() {
  const supabase = await obterCliente();
  const { data, error } = await supabase
    .from('favoritos')
    .select('*')
    .order('adicionado_em', { ascending: false });
  verificar(error);
  const favoritos = data.map(daLinhaDoBanco);
  chaves = new Set(favoritos.map((f) => chaveFavorito(f.tipo, f.id)));
  carregados = true;
  return favoritos;
}

// Os favoritos chegaram? Se não (internet caiu), os corações ficam desligados.
export function favoritosCarregados() {
  return carregados;
}

// Resposta na hora, pelo cache.
export function ehFavorito(tipo, id) {
  return chaves.has(chaveFavorito(tipo, id));
}

// Adiciona se não for favorito, remove se já for. Devolve true se passou a ser.
export async function alternarFavorito(item) {
  const supabase = await obterCliente();
  const linha = paraLinhaDoBanco(item);
  const chave = chaveFavorito(linha.tipo, linha.tmdb_id);

  if (chaves.has(chave)) {
    const { error } = await supabase.from('favoritos').delete().match({ tipo: linha.tipo, tmdb_id: linha.tmdb_id });
    verificar(error);
    chaves.delete(chave);
    return false;
  }
  const { error } = await supabase.from('favoritos').insert(linha);
  // "Já existe" (outra aba favoritou antes) também é sucesso para quem clicou.
  if (!jaExistia(error)) verificar(error);
  chaves.add(chave);
  return true;
}

// Leva os favoritos antigos do navegador para a conta. Os que já existem na
// conta são ignorados (ignoreDuplicates), sem dar erro.
export async function importarFavoritos(itens) {
  const supabase = await obterCliente();
  const { error } = await supabase
    .from('favoritos')
    .upsert(itens.map(paraLinhaDoBanco), { onConflict: 'user_id,tipo,tmdb_id', ignoreDuplicates: true });
  verificar(error);
}
