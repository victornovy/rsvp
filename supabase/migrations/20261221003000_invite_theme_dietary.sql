-- Convite mais completo e restrição alimentar no RSVP.
--
-- 1) `events.theme`: paleta da página do convite (/e e /c). A lista vive em
--    apps/app/src/lib/event-themes.ts; o `check` daqui repete as chaves
--    (supabase/tests/db-integration.sh falha se divergirem).
-- 2) `events.ask_dietary`: o organizador pede que cada convite informe
--    restrições alimentares do grupo (texto livre, para o buffet).
-- 3) `guests.dietary_restrictions`: a resposta, gravada no titular do grupo
--    (vale para ele e os acompanhantes). Nulo = nada informado.
-- 4) `respond_invite` ganha `p_dietary` (default null = mantém o que já
--    estava; texto vazio = apaga). A versão anterior é removida para não
--    haver duas sobrecargas ambíguas; o código em produção chama só com
--    argumentos nomeados que continuam existindo, então segue funcionando.
--
-- Compatível com o código já publicado: colunas novas têm default, e o
-- código novo só lê essas colunas por `select("*")` e só as grava quando o
-- organizador mexe nelas.

alter table public.events
  add column if not exists theme text not null default 'ameixa',
  add column if not exists ask_dietary boolean not null default false;

alter table public.events drop constraint if exists events_theme_check;
alter table public.events
  add constraint events_theme_check
  check (theme in ('ameixa', 'rosa', 'oliva', 'marinho', 'dourado', 'grafite'));

alter table public.guests
  add column if not exists dietary_restrictions text;

alter table public.guests drop constraint if exists guests_dietary_restrictions_check;
alter table public.guests
  add constraint guests_dietary_restrictions_check
  check (dietary_restrictions is null or char_length(dietary_restrictions) <= 300);

-- O organizador edita as colunas novas do evento (grants por coluna, ver
-- 20261206000000_enforce_people_limit.sql).
grant insert (theme, ask_dietary) on public.events to authenticated;
grant update (theme, ask_dietary) on public.events to authenticated;

-- respond_invite com restrição alimentar --------------------------------------
-- Mesmo corpo de 20261209000000_invite_list.sql, mais `p_dietary`, que vai
-- para o titular quando a resposta é "sim".

drop function if exists public.respond_invite(uuid, text, text[], integer, integer[]);

create or replace function public.respond_invite(
  p_guest_id uuid,
  p_response text,
  p_companions text[] default '{}',
  p_age integer default null,
  p_companion_ages integer[] default '{}',
  p_dietary text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_main     public.guests%rowtype;
  v_names    text[] := '{}';
  v_ages     integer[] := '{}';
  v_new      integer[] := '{}';  -- índices (em v_names) sem vaga com o mesmo nome
  v_keep     uuid[] := '{}';
  v_name     text;
  v_age      integer;
  v_id       uuid;
  i          integer;
begin
  if p_response not in ('yes', 'no') then
    raise exception using errcode = '22023', message = 'invalid response';
  end if;

  select * into v_main from public.guests
   where id = p_guest_id and main_guest_id is null
     for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'invite not found';
  end if;

  if p_response = 'no' then
    update public.guests set response = 'no' where id = p_guest_id and response <> 'no';
    update public.guests set response = 'no' where main_guest_id = p_guest_id and response <> 'no';
    return;
  end if;

  for i in 1 .. coalesce(array_length(p_companions, 1), 0) loop
    v_name := btrim(coalesce(p_companions[i], ''));
    if v_name = '' or char_length(v_name) > 200 then
      raise exception using errcode = '22023', message = 'invalid companion name';
    end if;
    v_names := v_names || v_name;
    v_ages := v_ages || p_companion_ages[i];
  end loop;

  update public.guests
     set response = 'yes',
         age = coalesce(p_age, age),
         dietary_restrictions = case
           when p_dietary is null then dietary_restrictions
           else nullif(btrim(p_dietary), '')
         end
   where id = p_guest_id;

  -- 1) mesmo nome: mesma vaga
  for i in 1 .. coalesce(array_length(v_names, 1), 0) loop
    select g.id into v_id
      from public.guests g
     where g.main_guest_id = p_guest_id
       and lower(g.name) = lower(v_names[i])
       and not (g.id = any(v_keep))
     order by (g.response = 'yes') desc, g.created_at, g.id
     limit 1;
    if found then
      update public.guests
         set response = 'yes', age = coalesce(v_ages[i], age)
       where id = v_id;
      v_keep := v_keep || v_id;
    else
      v_new := v_new || i;
    end if;
  end loop;

  -- 2) nomes novos: vagas que sobraram, depois vagas novas
  foreach i in array v_new loop
    v_name := v_names[i];
    v_age := v_ages[i];
    select g.id into v_id
      from public.guests g
     where g.main_guest_id = p_guest_id
       and not (g.id = any(v_keep))
     order by (g.response = 'yes'), g.created_at, g.id
     limit 1;
    if found then
      update public.credentials set status = 'revoked'
       where guest_id = v_id and status = 'active';
      update public.guests set name = v_name, age = v_age, response = 'yes' where id = v_id;
    else
      insert into public.guests (event_id, main_guest_id, name, age, response, guest_token)
      values (v_main.event_id, p_guest_id, v_name, v_age, 'yes',
              replace(gen_random_uuid()::text, '-', ''))
      returning id into v_id;
    end if;
    v_keep := v_keep || v_id;
  end loop;

  update public.guests set response = 'no'
   where main_guest_id = p_guest_id
     and response <> 'no'
     and not (id = any(v_keep));
end;
$$;

revoke execute on function public.respond_invite(uuid, text, text[], integer, integer[], text) from public, anon;
grant execute on function public.respond_invite(uuid, text, text[], integer, integer[], text) to authenticated, service_role;
