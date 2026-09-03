create extension if not exists vector;

create table if not exists public.ai_knowledge (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_id text not null,
  chunk_index integer not null default 0,
  title text not null default '',
  content text not null,
  checksum text not null,
  model_version text not null default 'google/gemini-embedding-2',
  embedding vector(3072) not null,
  updated_at timestamptz not null default now(),
  unique (source, source_id, chunk_index)
);

grant all on public.ai_knowledge to service_role;

alter table public.ai_knowledge enable row level security;

create index if not exists ai_knowledge_embedding_idx
  on public.ai_knowledge using hnsw ((embedding::halfvec(3072)) halfvec_cosine_ops);

create index if not exists ai_knowledge_source_idx on public.ai_knowledge (source);

create or replace function public.match_ai_knowledge(
  query_embedding vector(3072),
  match_count int default 6
)
returns table (
  source text,
  source_id text,
  title text,
  content text,
  similarity float
)
language sql
stable
security definer
set search_path = public
as $$
  select k.source, k.source_id, k.title, k.content,
         1 - (k.embedding::halfvec(3072) <=> query_embedding::halfvec(3072)) as similarity
  from public.ai_knowledge k
  order by k.embedding::halfvec(3072) <=> query_embedding::halfvec(3072)
  limit match_count;
$$;

revoke all on function public.match_ai_knowledge(vector, int) from public, anon, authenticated;
grant execute on function public.match_ai_knowledge(vector, int) to service_role;