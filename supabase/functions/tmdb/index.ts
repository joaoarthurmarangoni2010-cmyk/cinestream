// Intermediário do TMDB (Supabase Edge Function, roda em Deno na nuvem).
//
// O site não conhece a chave do TMDB. Ele pede para esta função, mandando o
// "token" do login. A função:
//   1. confere se o token é de alguém logado (senão: 401);
//   2. confere se o caminho pedido é um dos que o app usa (senão: 400);
//   3. pede ao TMDB com a chave guardada no secret TMDB_API_KEY e devolve a resposta.
//
// No painel do Supabase, a opção "Verify JWT" desta função fica DESLIGADA:
// a conferência do login é feita aqui dentro, com auth.getUser().
//
// Tudo fica neste ÚNICO arquivo (é só colar no editor do painel). As duas regras
// "puras" lá embaixo são exportadas e testadas no Node (tests/caminhos.test.js):
// por isso o servidor só liga quando o arquivo roda no Deno (veja o fim).

// ===== Regras puras (testadas no Node) =====

// Só estes caminhos da API do TMDB podem ser pedidos — exatamente os que o
// CineStream usa. Assim ninguém usa a nossa chave para outras partes da API.
const PERMITIDOS: RegExp[] = [
  /^\/(discover|search)\/(movie|tv)$/,          // listas e busca
  /^\/(movie|tv)\/\d+(\/watch\/providers)?$/,     // detalhes e "onde assistir"
  /^\/watch\/providers\/(movie|tv)$/,           // lista de serviços
  /^\/genre\/(movie|tv)\/list$/,                // gêneros
  /^\/person\/\d+$/,                            // página do ator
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

// ===== O servidor (só no Deno, na nuvem do Supabase) =====

// O site (GitHub Pages ou Live Server) chama esta função de outro endereço.
// Liberamos qualquer origem: quem protege é o token de login, não o endereço.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

function responderJson(corpo: unknown, status: number): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

async function atender(req: Request): Promise<Response> {
  // O navegador pergunta antes ("preflight") se pode chamar: respondemos que sim.
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  // 1. Quem está pedindo?
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return responderJson({ erro: 'login necessário' }, 401);
  // A biblioteca do Supabase é carregada aqui dentro (e não no topo do arquivo)
  // para o Node conseguir importar este arquivo nos testes.
  const { createClient } = await import('npm:@supabase/supabase-js@2');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  );
  const { data, error } = await supabase.auth.getUser(token);
  // 401 só quando o LOGIN é o problema (token inválido, vencido, conta apagada).
  // Outras falhas (ex.: o serviço de login fora do ar) viram 500 — assim o site
  // não manda a pessoa para a tela de login por um problema que não é dela.
  if (error && error.status !== 401 && error.status !== 403) {
    return responderJson({ erro: 'não foi possível conferir o login' }, 500);
  }
  if (error || !data.user) return responderJson({ erro: 'login necessário' }, 401);

  // 2. O que está pedindo?
  const url = new URL(req.url);
  const caminho = url.searchParams.get('caminho') ?? '';
  if (!caminhoPermitido(caminho)) return responderJson({ erro: 'caminho não permitido' }, 400);
  url.searchParams.delete('caminho');

  // 3. Pede ao TMDB com a chave do servidor.
  let resposta: Response;
  try {
    resposta = await fetch(montarUrlTmdb(caminho, url.searchParams, Deno.env.get('TMDB_API_KEY') ?? ''));
  } catch {
    return responderJson({ erro: 'TMDB fora do ar' }, 502);
  }
  // Um 401 do TMDB quer dizer "chave do servidor errada". Devolvemos 502 para o
  // site NÃO achar que é o login da pessoa que expirou.
  if (resposta.status === 401) return responderJson({ erro: 'chave do TMDB inválida no servidor' }, 502);

  return new Response(await resposta.text(), {
    status: resposta.status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

// Liga o servidor só quando estamos no Deno (na nuvem). No Node (testes),
// "Deno" não existe e nada é ligado.
if (typeof Deno !== 'undefined') Deno.serve(atender);
