create table if not exists public.sp_app_state (
  id smallint primary key check (id = 1),
  payload jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.sp_app_state enable row level security;
revoke all on public.sp_app_state from anon, authenticated;
grant all on public.sp_app_state to service_role;

create or replace function public.sp_save_state(p_payload jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.sp_app_state (id, payload)
  values (1, p_payload)
  on conflict (id) do nothing;
  return found;
end;
$$;

create or replace function public.sp_replace_state(p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.sp_app_state (id, payload)
  values (1, p_payload)
  on conflict (id) do update
  set payload = excluded.payload,
      revision = sp_app_state.revision + 1,
      updated_at = now();
end;
$$;

create or replace function public.sp_commit_state(p_before jsonb, p_after jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.sp_app_state
  set payload = p_after, revision = revision + 1, updated_at = now()
  where id = 1 and payload = p_before;
  return found;
end;
$$;

revoke all on function public.sp_save_state(jsonb) from public, anon, authenticated;
revoke all on function public.sp_replace_state(jsonb) from public, anon, authenticated;
revoke all on function public.sp_commit_state(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.sp_save_state(jsonb) to service_role;
grant execute on function public.sp_replace_state(jsonb) to service_role;
grant execute on function public.sp_commit_state(jsonb, jsonb) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sobat-media',
  'sobat-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;