-- Scragbadum! — usuário do banco usado pelo servidor do jogo (conexão direta pelo pooler).
-- Privilégio mínimo: lê e escreve só as tabelas do jogo; ignora RLS (o servidor é quem aplica as regras).
-- No Supabase, este usuário NÃO tem acesso ao esquema auth: o que o painel precisa de lá
-- (e-mail da equipe, achar conta por e-mail) passa por funções SECURITY DEFINER abaixo.
-- A senha nunca fica no repositório: defina com
--   alter role scragbadum_app login password '...';
-- e use em SUPABASE_DB_URL como usuário "scragbadum_app.<ref-do-projeto>".

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'scragbadum_app') then
    create role scragbadum_app nologin bypassrls;
  end if;
end;
$$;

grant usage on schema public to scragbadum_app;
grant select, insert, update, delete on all tables in schema public to scragbadum_app;
grant usage, select on all sequences in schema public to scragbadum_app;
alter default privileges in schema public grant select, insert, update, delete on tables to scragbadum_app;
alter default privileges in schema public grant usage, select on sequences to scragbadum_app;
grant execute on function public.commit_game_transition(uuid, integer, jsonb, uuid, uuid, text, jsonb) to scragbadum_app;
grant execute on function public.close_inactive_rooms(interval) to scragbadum_app;
grant execute on function public.hit_rate_limit(text, integer, integer) to scragbadum_app;
grant execute on function public.purge_rate_limits() to scragbadum_app;

-- E-mail e papéis da equipe (tela Equipe do painel).
create or replace function public.staff_members()
returns table (id uuid, email text, roles text[], since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text, array_agg(ur.role order by ur.role), min(ur.granted_at)
  from public.user_roles ur join auth.users u on u.id = ur.user_id
  group by u.id, u.email
  order by min(ur.granted_at);
$$;

-- Conta pelo e-mail (para dar acesso à equipe). Só contas com e-mail, nunca anônimas.
create or replace function public.user_id_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u where lower(u.email) = lower(p_email) limit 1;
$$;

revoke all on function public.staff_members() from public, anon, authenticated;
revoke all on function public.user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.staff_members() to service_role, scragbadum_app;
grant execute on function public.user_id_by_email(text) to service_role, scragbadum_app;
