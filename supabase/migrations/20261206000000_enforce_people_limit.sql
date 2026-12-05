-- Limite do plano grátis e lotação garantidos no banco.
--
-- Antes desta migração o limite de 25 pessoas do plano grátis era só o
-- valor inicial de `events.max_people`: o organizador podia gravar qualquer
-- número (pelo app ou direto pela API REST do Supabase, já que a policy
-- `events_update_owner` libera todas as colunas), e a checagem de lotação
-- confiava nesse número. Também podia marcar `is_paid` sozinho (ou trocar
-- `owner_id`/`public_token`) e inserir convidados confirmados direto em
-- `guests`, sem passar pelo LIMIT_REACHED.
--
-- Aqui ficam três regras:
--
-- 1) events: permissão por coluna. `anon` não escreve nada; `authenticated`
--    só insere/edita as colunas que o organizador usa. `is_paid` (webhook de
--    pagamento), `owner_id`/`public_token` depois de criados, `id` e
--    timestamps ficam só com a service_role.
-- 2) events: `max_people` não pode passar do teto contratado (25, ou o
--    maior `people_limit` de um add-on `scale` ativo). Ignorada para quem
--    não é `anon`/`authenticated` (service_role do webhook e migrações),
--    cujas escritas já são validadas no servidor.
-- 3) guests: nenhuma confirmação (`response = 'yes'`) passa da lotação
--    efetiva = menor entre `max_people` e o teto contratado. Vale também
--    para a service_role — é a trava que fecha a condição de corrida do
--    "ler contagem, depois inserir": a linha do evento é travada com
--    `for update`, então confirmações simultâneas do mesmo evento são
--    serializadas e a segunda já enxerga a primeira.
--
-- O 25 aqui espelha FREE_PEOPLE_LIMIT em packages/pricing — mude os dois
-- juntos (aparece em event_people_cap e em enforce_event_plan_limits). O
-- teste supabase/tests/db-integration.sh falha se divergirem. Os testes de
-- todas estas regras ficam em supabase/tests/database/.
--
-- Códigos de erro (SQLSTATE) que o app traduz para a resposta da API:
--   RS402 → PLAN_LIMIT      (max_people acima do teto contratado)
--   RS409 → LIMIT_REACHED   (lotação do evento atingida)
--   42501 → FORBIDDEN       (padrão do Postgres: coluna sem permissão)

-- 1) permissões por coluna em events ----------------------------------------
--
-- O Supabase concede INSERT/UPDATE na tabela inteira a anon e authenticated
-- (default privileges). Um grant de tabela vale para todas as colunas e
-- torna os grants por coluna inócuos, então primeiro revogamos o de tabela.
-- Ao adicionar uma coluna em events que o organizador deve editar, inclua-a
-- no grant correspondente (numa migração nova).
revoke insert, update on public.events from anon, authenticated;

grant insert (
  owner_id, title, description, event_date, location, image_url,
  max_people, anti_penetra, public_token, whatsapp_message_template
) on public.events to authenticated;

grant update (
  title, description, event_date, location, image_url,
  max_people, anti_penetra, status, whatsapp_message_template
) on public.events to authenticated;

create or replace function public.event_people_cap(p_event_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(
    25,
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

-- 2) teto do plano em events --------------------------------------------------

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
    v_cap := 25;
    if new.max_people > v_cap then
      raise exception using errcode = 'RS402', message = 'max_people above plan limit',
        detail = v_cap::text;
    end if;
    return new;
  end if;

  -- Só barra aumento: reduzir (ou manter um valor herdado) é sempre permitido.
  -- A consulta é a mesma de event_people_cap, mas feita aqui com o papel de
  -- quem chama (sujeita ao RLS "owner reads addons", que já permite ao dono
  -- ler os add-ons do próprio evento): esta função não pode ser
  -- security definer porque depende de current_user, e event_people_cap
  -- não é executável por `authenticated`.
  if new.max_people > old.max_people then
    select greatest(25, coalesce(max(a.people_limit), 0)) into v_cap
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

create trigger events_enforce_plan_limits
  before insert or update on public.events
  for each row execute function public.enforce_event_plan_limits();

-- 3) lotação em guests --------------------------------------------------------

-- security definer: precisa contar todos os confirmados e travar a linha do
-- evento independentemente do RLS de quem escreve. Não recebe input além da
-- própria linha sendo gravada e não é chamável via RPC (retorna trigger).
create or replace function public.enforce_guest_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max_people integer;
  v_limit      integer;
  v_confirmed  integer;
begin
  if new.response <> 'yes' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.response = 'yes' and old.event_id = new.event_id then
    return new;
  end if;

  select e.max_people into v_max_people
    from public.events e
   where e.id = new.event_id
     for update;

  v_limit := least(v_max_people, public.event_people_cap(new.event_id));

  -- Linhas já processadas pelo mesmo comando (ex.: titular + acompanhantes
  -- num insert de várias linhas) são visíveis aqui, então o grupo conta
  -- inteiro.
  select count(*) into v_confirmed
    from public.guests g
   where g.event_id = new.event_id
     and g.response = 'yes'
     and g.id <> new.id;

  if v_confirmed + 1 > v_limit then
    raise exception using errcode = 'RS409', message = 'event capacity reached',
      detail = v_limit::text;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_guest_capacity() from public, anon, authenticated;

create trigger guests_enforce_capacity
  before insert or update of response, event_id on public.guests
  for each row execute function public.enforce_guest_capacity();
