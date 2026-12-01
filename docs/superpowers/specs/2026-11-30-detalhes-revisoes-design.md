# Detalhes das revisões — Design curto

Data: 2026-11-30 · 4ª de 4 melhorias

1. Busca em modo Séries: `aria-label` acompanha o placeholder ("Buscar série").
2. Corações desligados (favoritos não carregaram) voltam a funcionar quando `atualizarCoracoes` carrega com sucesso.
3. Favoritar em duas abas: erro `23505` (já existe) no insert conta como sucesso.
4. supabase-js fixado em `2.120.0`.
5. Marca de versão (escolhida pelo autor): `scripts/carimbar-versao.mjs` acrescenta/atualiza `?v=<versão>` em todos os imports relativos de `js/*.js` e nos `src`/`href` locais dos `*.html`; rodado antes de cada publicação (`npm run versao`). Função pura `carimbar(texto, versao)` testada. Custo aceito: toda publicação altera todos os arquivos (só a marca).
