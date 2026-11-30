-- Banco do CineStream. Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo sem problema.

-- Um favorito = uma linha. Um mesmo filme/série só pode aparecer uma vez por pessoa.
create table if not exists public.favoritos (
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  tipo          text        not null check (tipo in ('filme', 'serie')),
  tmdb_id       integer     not null,
  title         text        not null,
  poster_path   text,
  vote_average  real,
  vote_count    integer,
  adicionado_em timestamptz not null default now(),
  primary key (user_id, tipo, tmdb_id)
);

-- RLS ("segurança por linha"): cada pessoa só enxerga e mexe nas próprias linhas.
alter table public.favoritos enable row level security;

drop policy if exists "ver os próprios favoritos" on public.favoritos;
create policy "ver os próprios favoritos" on public.favoritos
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "adicionar os próprios favoritos" on public.favoritos;
create policy "adicionar os próprios favoritos" on public.favoritos
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "remover os próprios favoritos" on public.favoritos;
create policy "remover os próprios favoritos" on public.favoritos
  for delete to authenticated using (user_id = auth.uid());

-- Projetos novos podem não liberar tabelas novas para o site automaticamente.
-- (Não há "update": um favorito só é adicionado ou removido.)
grant select, insert, delete on public.favoritos to authenticated;
