-- Convites por lista, resposta pelo organizador, entrada manual na portaria e
-- idade dos convidados (etapa 1: banco). Especificação em
-- docs/convites-por-lista.md.
--
-- Compatível com o código em produção: toda coluna nova tem padrão, e um
-- evento em `invite_mode = 'open'` (o padrão) se comporta como antes, com uma
-- exceção deliberada — quem deixa de estar confirmado perde o QR (antes a
-- credencial continuava ativa e entrava na portaria).
--
-- Regras novas, todas garantidas aqui (o fluxo público usa a service_role e
-- não tem RLS protegendo):
--
-- 1) Modo lista fechado: num evento `invite_mode = 'list'`, só o organizador
--    (`authenticated`) cria titulares. O fluxo público (service_role/anon) não
--    cria nomes novos — só responde convites existentes.
-- 2) Cota de acompanhantes: um titular com `companions_allowed` não ganha
--    mais acompanhantes do que isso (a linha do titular é travada, então dois
--    pedidos simultâneos não passam juntos). Nulo = sem cota no modo aberto;
--    no modo lista, nulo vale `events.default_companions` (titular que
--    confirmou pelo link aberto antes de o evento virar lista), e titular
--    criado sem cota já nasce com esse padrão.
-- 3) Convite cancelado (`cancelled_at` no titular): titular e acompanhantes
--    passam a `response = 'no'` e ninguém do convite volta a confirmar até o
--    organizador reabrir o convite.
-- 4) Revogação: quem sai de `response = 'yes'` tem a credencial ativa
--    revogada na hora. Credencial já usada (entrou) fica como está.
-- 5) `responded_by` é preenchido pelo banco: `organizer` quando a resposta
--    muda pelo client autenticado, `guest` pelo fluxo público.
-- 6) O fluxo público não mexe em `companions_allowed` nem em `cancelled_at`.
-- 7) Entrada manual (`checkin_manual`) e busca por nome (`checkin_search`) na
--    portaria: só com `events.allow_manual_checkin` ligado e link de
--    validador válido; a entrada manual consome a mesma credencial do QR, de
--    forma atômica, então cada pessoa entra uma vez só.
-- 8) Credencial só para confirmado: nenhuma credencial é criada ou reativada
--    para quem não está com `response = 'yes'` ou tem o convite cancelado.
-- 9) `respond_invite`: resposta do convite (titular + acompanhantes) numa
--    transação só, para o organizador e para o fluxo público.
--
-- Códigos de erro (SQLSTATE) novos, para dbWriteError():
--   RS403 → INVITE_ONLY       (titular criado pelo fluxo público em modo lista)
--   RS410 → INVITE_CANCELLED  (confirmação num convite cancelado)
--   RS422 → COMPANION_LIMIT   (acompanhantes acima da cota do convite)
--   RS412 → NOT_CONFIRMED     (credencial para quem não está confirmado)

-- colunas -------------------------------------------------------------------

alter table public.events
  add column invite_mode text not null default 'open'
    constraint events_invite_mode_check check (invite_mode in ('open', 'list')),
  add column default_companions integer not null default 0
    constraint events_default_companions_check check (default_companions between 0 and 10),
  add column allow_manual_checkin boolean not null default false,
  add column ask_age boolean not null default false,
  add column child_age_limit integer
    constraint events_child_age_limit_check check (child_age_limit between 0 and 17);

alter table public.guests
  add column companions_allowed integer
    constraint guests_companions_allowed_check check (companions_allowed between 0 and 10),
  add column cancelled_at timestamptz,
  add column responded_by text
    constraint guests_responded_by_check check (responded_by in ('guest', 'organizer')),
  add column age integer
    constraint guests_age_check check (age between 0 and 120),
  -- Cota e cancelamento são do convite, ou seja, do titular.
  add constraint guests_invite_fields_on_main_check
    check (main_guest_id is null or (companions_allowed is null and cancelled_at is null));

alter table public.credentials
  add column checkin_method text not null default 'qr'
    constraint credentials_checkin_method_check check (checkin_method in ('qr', 'manual'));

-- O organizador edita as colunas novas do evento (grants por coluna da
-- migração 20261206000000_enforce_people_limit.sql).
grant insert (invite_mode, default_companions, allow_manual_checkin, ask_age, child_age_limit)
  on public.events to authenticated;
grant update (invite_mode, default_companions, allow_manual_checkin, ask_age, child_age_limit)
  on public.events to authenticated;

-- regras 1, 2, 3, 5 e 6 (antes de gravar) -----------------------------------
--
-- Não é security definer: depende de current_user para saber se a escrita
-- vem do organizador (`authenticated`) ou do fluxo público (`service_role`).
-- As leituras abaixo passam no RLS de quem escreve: a service_role ignora o
-- RLS e o organizador enxerga as linhas do próprio evento (as de outro
-- organizador já seriam recusadas pelo RLS de guests).

create or replace function public.enforce_guest_invite()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_public    boolean := current_user in ('anon', 'service_role');
  v_event     public.events%rowtype;
  v_main      public.guests%rowtype;
  v_cancelled timestamptz;
  v_count     integer;
  v_quota     integer;
begin
  -- 6) o fluxo público não mexe na cota nem no cancelamento
  if v_public and tg_op = 'UPDATE'
     and (new.companions_allowed is distinct from old.companions_allowed
          or new.cancelled_at is distinct from old.cancelled_at) then
    raise exception using errcode = '42501',
      message = 'companions_allowed and cancelled_at are organizer-only';
  end if;

  if new.main_guest_id is null then
    -- titular -----------------------------------------------------------
    if tg_op = 'INSERT' then
      select * into v_event from public.events where id = new.event_id;
      if found and v_event.invite_mode = 'list' then
        -- 1) modo lista fechado
        if v_public then
          raise exception using errcode = 'RS403', message = 'event is invite-only';
        end if;
        if new.companions_allowed is null then
          new.companions_allowed := v_event.default_companions;
        end if;
      end if;
    end if;

    -- 3) cancelar o convite desconfirma o titular (os acompanhantes são
    -- desconfirmados pelo trigger de depois, guests_after_change)
    if tg_op = 'UPDATE' and new.cancelled_at is not null and old.cancelled_at is null then
      new.response := 'no';
    end if;
    v_cancelled := new.cancelled_at;
  else
    -- acompanhante: trava o titular para a cota valer sob concorrência
    select * into v_main from public.guests where id = new.main_guest_id for update;
    if not found or v_main.event_id <> new.event_id then
      raise exception using errcode = '23503', message = 'main guest not found in this event';
    end if;
    if v_main.main_guest_id is not null then
      raise exception using errcode = '23514', message = 'a companion cannot have companions';
    end if;

    -- 2) cota de acompanhantes (sem cota no convite, em modo lista vale o
    -- padrão do evento)
    v_quota := v_main.companions_allowed;
    if v_quota is null then
      select case when e.invite_mode = 'list' then e.default_companions end
        into v_quota
        from public.events e
       where e.id = new.event_id;
    end if;
    if v_quota is not null
       and (tg_op = 'INSERT' or new.main_guest_id is distinct from old.main_guest_id) then
      select count(*) into v_count
        from public.guests g
       where g.main_guest_id = new.main_guest_id
         and g.id <> new.id;
      if v_count + 1 > v_quota then
        raise exception using errcode = 'RS422', message = 'companion limit reached',
          detail = v_quota::text;
      end if;
    end if;
    v_cancelled := v_main.cancelled_at;
  end if;

  -- 3) convite cancelado não volta a confirmar
  if v_cancelled is not null and new.response = 'yes'
     and (tg_op = 'INSERT' or old.response <> 'yes') then
    raise exception using errcode = 'RS410', message = 'invite cancelled';
  end if;

  -- 5) quem respondeu (o superusuário de migrações/admin grava o que mandar)
  if (tg_op = 'INSERT' and new.response <> 'pending')
     or (tg_op = 'UPDATE' and new.response is distinct from old.response) then
    if current_user = 'authenticated' then
      new.responded_by := 'organizer';
    elsif v_public then
      new.responded_by := 'guest';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_guest_invite() from public, anon, authenticated;

create trigger guests_enforce_invite
  before insert or update on public.guests
  for each row execute function public.enforce_guest_invite();

-- regras 3 e 4 (depois de gravar) ---------------------------------------------
--
-- security definer: revoga credenciais e desconfirma acompanhantes qualquer
-- que seja o papel de quem escreveu. Só age sobre a própria linha alterada e
-- os acompanhantes dela; não é chamável via RPC (retorna trigger).

create or replace function public.guests_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 4) deixou de estar confirmado: o QR ativo deixa de valer
  if old.response = 'yes' and new.response <> 'yes' then
    update public.credentials
       set status = 'revoked'
     where guest_id = new.id
       and status = 'active';
  end if;

  -- 3) convite cancelado: desconfirma os acompanhantes (cada update dispara
  -- este mesmo trigger para a linha do acompanhante, que revoga o QR dela)
  if new.main_guest_id is null and new.cancelled_at is not null and old.cancelled_at is null then
    update public.guests
       set response = 'no', responded_by = 'organizer'
     where main_guest_id = new.id
       and response <> 'no';
  end if;

  return null;
end;
$$;

revoke execute on function public.guests_after_change() from public, anon, authenticated;

create trigger guests_after_change
  after update of response, cancelled_at on public.guests
  for each row execute function public.guests_after_change();

-- 7) portaria: entrada manual e busca por nome --------------------------------
--
-- Mesmo modelo de confiança de checkin_credential: chamadas só pelo servidor
-- (service_role), autorizadas pelo token de um access_link de validador
-- ativo. Ambas exigem `allow_manual_checkin` ligado no evento.

create or replace function public.checkin_manual(p_guest_id uuid, p_link_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_link  public.access_links%rowtype;
  v_event public.events%rowtype;
  v_guest public.guests%rowtype;
  v_cred  public.credentials%rowtype;
begin
  select * into v_link from public.access_links
   where token = p_link_token
     and kind = 'validator'
     and revoked = false
     and (expires_at is null or expires_at > now());
  if not found then
    return jsonb_build_object('result', 'link_invalid');
  end if;

  select * into v_event from public.events where id = v_link.event_id;
  if not v_event.allow_manual_checkin then
    return jsonb_build_object('result', 'manual_disabled');
  end if;

  select * into v_guest from public.guests
   where id = p_guest_id and event_id = v_link.event_id;
  if not found then
    return jsonb_build_object('result', 'invalid');
  end if;

  -- Consome a credencial ativa de forma atômica, como o QR: duas entradas
  -- simultâneas da mesma pessoa não dão `valid` duas vezes.
  update public.credentials
     set status = 'used', checked_in_at = now(), checked_in_by = p_link_token,
         checkin_method = 'manual'
   where guest_id = v_guest.id
     and event_id = v_link.event_id
     and status = 'active'
  returning * into v_cred;

  if found then
    return jsonb_build_object('result', 'valid', 'guest_name', v_guest.name);
  end if;

  select * into v_cred from public.credentials
   where guest_id = v_guest.id and status = 'used'
   order by checked_in_at desc
   limit 1;
  if found then
    return jsonb_build_object(
      'result', 'already_used',
      'guest_name', v_guest.name,
      'checked_in_at', v_cred.checked_in_at
    );
  end if;

  return jsonb_build_object('result', 'not_confirmed', 'guest_name', v_guest.name);
end;
$$;

revoke execute on function public.checkin_manual(uuid, text) from public, anon, authenticated;
grant execute on function public.checkin_manual(uuid, text) to service_role;

-- Busca para a portaria: no mínimo 3 letras, no máximo 5 resultados, só
-- pessoas com credencial (ativa ou usada) — a portaria nunca recebe a lista
-- inteira nem quem não confirmou.
create or replace function public.checkin_search(p_link_token text, p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_link  public.access_links%rowtype;
  v_query text := lower(btrim(coalesce(p_query, '')));
begin
  select * into v_link from public.access_links
   where token = p_link_token
     and kind = 'validator'
     and revoked = false
     and (expires_at is null or expires_at > now());
  if not found then
    return jsonb_build_object('result', 'link_invalid');
  end if;

  if not (select e.allow_manual_checkin from public.events e where e.id = v_link.event_id) then
    return jsonb_build_object('result', 'manual_disabled');
  end if;

  if char_length(v_query) < 3 then
    return jsonb_build_object('result', 'query_too_short');
  end if;

  return jsonb_build_object('result', 'ok', 'guests', coalesce((
    select jsonb_agg(row_to_json(r) order by r.name)
      from (
        select g.id,
               g.name,
               m.name as main_guest_name,
               case when bool_or(c.status = 'active') then 'active' else 'used' end as status
          from public.guests g
          join public.credentials c on c.guest_id = g.id and c.status in ('active', 'used')
          left join public.guests m on m.id = g.main_guest_id
         where g.event_id = v_link.event_id
           and strpos(lower(g.name), v_query) > 0
         group by g.id, g.name, m.name
         order by g.name
         limit 5
      ) r
  ), '[]'::jsonb));
end;
$$;

revoke execute on function public.checkin_search(text, text) from public, anon, authenticated;
grant execute on function public.checkin_search(text, text) to service_role;

-- 8) credencial só para quem está confirmado --------------------------------
--
-- A página da credencial e a reemissão criam QR sob demanda. Sem esta trava,
-- quem respondeu "não vou" (ou teve o convite cancelado) ganhava um QR novo
-- e válido só de abrir a página — anulando a revogação da regra 4.
--
-- security definer: precisa ler o convite qualquer que seja o papel de quem
-- grava; só lê a pessoa da própria credencial e o titular dela.

create or replace function public.enforce_credential_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guest     public.guests%rowtype;
  v_cancelled timestamptz;
begin
  if new.status <> 'active' or (tg_op = 'UPDATE' and old.status = 'active') then
    return new;
  end if;

  select * into v_guest from public.guests where id = new.guest_id;
  v_cancelled := v_guest.cancelled_at;
  if v_guest.main_guest_id is not null then
    select g.cancelled_at into v_cancelled from public.guests g where g.id = v_guest.main_guest_id;
  end if;

  if v_guest.response is distinct from 'yes' or v_cancelled is not null
     or v_guest.event_id <> new.event_id then
    raise exception using errcode = 'RS412', message = 'guest not confirmed';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_credential_confirmed() from public, anon, authenticated;

create trigger credentials_enforce_confirmed
  before insert or update of status on public.credentials
  for each row execute function public.enforce_credential_confirmed();

-- 9) resposta do convite numa transação só -----------------------------------
--
-- Usada pelo organizador (client autenticado, sujeito ao RLS) e pelo
-- convidado (service_role, depois de o servidor validar o guest_token).
-- Não é security definer: roda com o papel de quem chama, então o RLS e os
-- triggers acima (inclusive `responded_by`) valem como numa escrita direta.
--
-- Acompanhantes são "vagas" do convite. Na confirmação, quem já está na
-- lista com o mesmo nome continua na mesma vaga (e com o mesmo QR); nomes
-- novos ocupam as vagas que sobraram (renomeando — o QR antigo da vaga é
-- revogado, para não servir à outra pessoa) e só então criam vagas novas
-- (sujeitas à cota). Vagas que sobram ficam desconfirmadas — o QR delas é
-- revogado pelo trigger. Tudo ou nada: se a lotação ou a cota estourar, nada
-- é gravado.
--
-- Idade (opcional, `events.ask_age`): `p_age` é a do titular e
-- `p_companion_ages[i]` a do i-ésimo nome de `p_companions`. Nulo = não
-- informado (mantém a idade de quem continua na mesma vaga). Quem exige a
-- idade é a rota (só no fluxo do convidado); o banco só valida a faixa.
create or replace function public.respond_invite(
  p_guest_id uuid,
  p_response text,
  p_companions text[] default '{}',
  p_age integer default null,
  p_companion_ages integer[] default '{}'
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
     set response = 'yes', age = coalesce(p_age, age)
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

revoke execute on function public.respond_invite(uuid, text, text[], integer, integer[]) from public, anon;
grant execute on function public.respond_invite(uuid, text, text[], integer, integer[]) to authenticated, service_role;
