-- Plano grátis passa de 25 para 30 pessoas por evento (revisão de preços
-- frente aos concorrentes, 12/2026). O 30 espelha FREE_PEOPLE_LIMIT em
-- packages/pricing — mude os dois juntos; supabase/tests/db-integration.sh
-- falha no CI se divergirem.
--
-- Compatível com o código em produção nos dois sentidos: o app antigo
-- limita a 25 na UI (abaixo do novo teto); o app novo, enquanto esta
-- migração não chega, recebe RS402 entre 26 e 30, traduzido por
-- dbWriteError().
--
-- Mesmas funções da migração 20261206000000_enforce_people_limit.sql, só
-- com o teto grátis trocado.

alter table public.events alter column max_people set default 30;

create or replace function public.event_people_cap(p_event_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(
    30,
    coalesce(
      (select max(a.people_limit)
         from public.event_addons a
        where a.event_id = p_event_id
          and a.addon = 'scale'
          and a.status = 'active'),
      0
    )
  );
$$;

revoke execute on function public.event_people_cap(uuid) from public, anon, authenticated;
grant execute on function public.event_people_cap(uuid) to service_role;

create or replace function public.enforce_event_plan_limits()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_cap integer;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Evento novo não tem add-on: o teto é o do plano grátis.
    v_cap := 30;
    if new.max_people > v_cap then
      raise exception using errcode = 'RS402', message = 'max_people above plan limit',
        detail = v_cap::text;
    end if;
    return new;
  end if;

  -- Só barra aumento: reduzir (ou manter um valor herdado) é sempre permitido.
  -- Mesma consulta de event_people_cap, feita com o papel de quem chama
  -- (ver o comentário na migração 20261206000000).
  if new.max_people > old.max_people then
    select greatest(30, coalesce(max(a.people_limit), 0)) into v_cap
      from public.event_addons a
     where a.event_id = new.id
       and a.addon = 'scale'
       and a.status = 'active';
    if new.max_people > v_cap then
      raise exception using errcode = 'RS402', message = 'max_people above plan limit',
        detail = v_cap::text;
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_event_plan_limits() from public, anon, authenticated;
