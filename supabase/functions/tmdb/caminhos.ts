// Regras do intermediário que NÃO dependem do Supabase nem do Deno.
// Ficam num arquivo separado para poderem ser testadas no Node (npm test).

// Só estes caminhos da API do TMDB podem ser pedidos — exatamente os que o
// CineStream usa. Assim ninguém usa a nossa chave para outras partes da API.
const PERMITIDOS: RegExp[] = [
  /^\/(discover|search)\/(movie|tv)$/,          // listas e busca
  /^\/(movie|tv)\/\d+(\/watch\/providers)?$/,     // detalhes e "onde assistir"
  /^\/watch\/providers\/(movie|tv)$/,           // lista de serviços
  /^\/genre\/(movie|tv)\/list$/,                // gêneros
];

export function caminhoPermitido(caminho: string): boolean {
  return PERMITIDOS.some((regra) => regra.test(caminho));
}

// Monta a URL do TMDB com a chave do SERVIDOR. Se alguém mandar um "api_key"
// próprio nos parâmetros, ele é substituído pelo nosso.
export function montarUrlTmdb(caminho: string, params: URLSearchParams, chave: string): string {
  const busca = new URLSearchParams(params);
  busca.set('api_key', chave);
  return `https://api.themoviedb.org/3${caminho}?${busca}`;
}
