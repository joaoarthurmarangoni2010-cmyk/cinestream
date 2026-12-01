// Regras para trailer, elenco e equipe (testadas no Node: nada aqui mexe na página).

// ===== Trailer =====

// Ordem de preferência. Cada regra é testada em todos os vídeos antes de
// passar para a próxima; em cada uma, vídeos "oficiais" vêm primeiro.
const PREFERENCIAS = [
  (v) => v.iso_639_1 === 'pt' && v.iso_3166_1 === 'BR', // português do Brasil
  (v) => v.iso_639_1 === 'pt',                          // outro português
  (v) => v.iso_639_1 === 'en',                          // inglês
  () => true,                                           // qualquer idioma
];

// Devolve a "key" do YouTube do melhor trailer, ou null se não houver nenhum.
// Trailer sempre ganha de Teaser; outros tipos (Clip, Featurette...) não servem.
export function escolherTrailer(videos) {
  const doYoutube = (videos ?? []).filter((v) => v.site === 'YouTube' && v.key);
  for (const tipo of ['Trailer', 'Teaser']) {
    const doTipo = doYoutube.filter((v) => v.type === tipo);
    for (const regra of PREFERENCIAS) {
      const candidatos = doTipo.filter(regra);
      const escolhido = candidatos.find((v) => v.official) ?? candidatos[0];
      if (escolhido) return escolhido.key;
    }
  }
  return null;
}

// ===== Equipe =====

const LIMITE_PRODUCAO = 3;

// Nomes da equipe com um dos cargos dados, sem repetir.
function nomesComCargo(equipe, cargos) {
  const nomes = equipe.filter((p) => cargos.includes(p.job)).map((p) => p.name);
  return [...new Set(nomes)];
}

// Resume "quem fez" em grupos, na ordem em que aparecem na página.
// Grupos sem ninguém ficam de fora.
export function resumirEquipe(titulo) {
  const equipe = titulo.credits?.crew ?? [];
  const serie = titulo.tipo === 'serie';
  // Em séries, quase ninguém é creditado como "Producer": o comum é "Executive Producer".
  const cargosProducao = serie ? ['Producer', 'Executive Producer'] : ['Producer'];
  const empresas = titulo.production_companies ?? [];

  const grupos = [
    { rotulo: 'Criação', nomes: serie ? [...new Set((titulo.created_by ?? []).map((p) => p.name))] : [] },
    { rotulo: 'Direção', nomes: nomesComCargo(equipe, ['Director']) },
    { rotulo: 'Roteiro', nomes: nomesComCargo(equipe, ['Screenplay', 'Writer', 'Story', 'Novel']) },
    { rotulo: 'Produção', nomes: nomesComCargo(equipe, cargosProducao).slice(0, LIMITE_PRODUCAO) },
    {
      rotulo: 'Produtoras',
      nomes: empresas.map((e) => e.name),
      logos: empresas.map((e) => ({ nome: e.name, logo_path: e.logo_path })),
    },
  ];
  return grupos.filter((g) => g.nomes.length > 0);
}

// ===== Elenco =====

const LIMITE_ELENCO = 10;

// Os principais atores (o TMDB já manda na ordem de importância).
export function elencoPrincipal(titulo) {
  return (titulo.credits?.cast ?? []).slice(0, LIMITE_ELENCO).map((ator) => ({
    id: ator.id,
    nome: ator.name,
    personagem: ator.character,
    foto_path: ator.profile_path,
  }));
}

// "Keanu Reeves" → "KR": aparece no lugar da foto quando o ator não tem foto.
export function iniciais(nome) {
  const partes = String(nome ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  return partes.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}
