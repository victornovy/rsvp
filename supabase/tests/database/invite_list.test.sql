-- Convites por lista, resposta pelo organizador, revogação de QR e entrada
-- manual na portaria (migração 20261209000000_invite_list.sql).
--
-- Mesmo padrão de plan_limits.test.sql: transação desfeita no fim;
-- `pg_temp.act_as` age como o organizador logado; `set local role
-- service_role` age como o servidor no fluxo público.

begin;
create extension if not exists pgtap with schema extensions;
select plan(57);

-- fixtures -------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'dono@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'outro@test.local');

-- L = evento em modo lista; O = evento em modo aberto; X = outro organizador
insert into public.events (id, owner_id, title, event_date, public_token, invite_mode, default_companions, anti_penetra) values
  ('20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000d1', 'Lista', now(), 'inv-l', 'list', 1, true),
  ('20000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000d1', 'Aberto', now(), 'inv-o', 'open', 0, true),
  ('20000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000d2', 'Outro', now(), 'inv-x', 'list', 0, true);

insert into public.access_links (event_id, token) values
  ('20000000-0000-0000-0000-00000000000a', 'link-l'),
  ('20000000-0000-0000-0000-00000000000b', 'link-o');
insert into public.access_links (event_id, token, revoked) values
  ('20000000-0000-0000-0000-00000000000a', 'link-l-revogado', true);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create function pg_temp.guest(p_token text) returns public.guests language sql as $$
  select * from public.guests where guest_token = p_token
$$;

create function pg_temp.cred_status(p_token text) returns text language sql as $$
  select c.status from public.credentials c
    join public.guests g on g.id = c.guest_id
   where g.guest_token = p_token
   order by c.created_at desc limit 1
$$;

-- 1) colunas novas e grants --------------------------------------------------

select is(
  (select row(invite_mode, default_companions, allow_manual_checkin, ask_age, child_age_limit)::text
     from public.events where public_token = 'inv-o'),
  row('open', 0, false, false, null::int)::text,
  'evento sem as colunas novas fica em modo aberto e sem as opções');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');

select lives_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, invite_mode,
       default_companions, allow_manual_checkin, ask_age, child_age_limit)
     values (auth.uid(), 'Novo', now(), 'inv-new', 'list', 2, true, true, 5) $$,
  'organizador cria evento com as opções novas');

select lives_ok(
  $$ update public.events set invite_mode = 'open', default_companions = 0,
       allow_manual_checkin = false, ask_age = false, child_age_limit = null
      where public_token = 'inv-new' $$,
  'organizador edita as opções novas');

select throws_ok(
  $$ update public.events set default_companions = 11 where public_token = 'inv-new' $$,
  '23514', null, 'cota padrão acima de 10 é recusada');

select throws_ok(
  $$ update public.events set child_age_limit = 18 where public_token = 'inv-new' $$,
  '23514', null, 'idade-limite de criança acima de 17 é recusada');

-- 2) modo lista fechado -------------------------------------------------------

select lives_ok(
  $$ insert into public.guests (event_id, name, contact, guest_token) values
       ('20000000-0000-0000-0000-00000000000a', 'Maria', '+5511999990001', 'l-maria'),
       ('20000000-0000-0000-0000-00000000000a', 'Joao', null, 'l-joao') $$,
  'organizador cadastra convites no modo lista');

select is((pg_temp.guest('l-maria')).companions_allowed, 1,
  'convite sem cota herda default_companions do evento');
select is((pg_temp.guest('l-maria')).response, 'pending', 'convite nasce pendente');

select lives_ok(
  $$ insert into public.guests (event_id, name, guest_token, companions_allowed)
     values ('20000000-0000-0000-0000-00000000000a', 'Familia Silva', 'l-silva', 3) $$,
  'organizador define cota própria no convite');

select throws_ok(
  $$ insert into public.guests (event_id, name, guest_token)
     values ('20000000-0000-0000-0000-00000000000c', 'Intruso', 'x-intruso') $$,
  '42501', null, 'organizador não cadastra convite no evento de outro');

reset role;
set local role service_role;

select throws_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     values ('20000000-0000-0000-0000-00000000000a', 'Penetra', 'yes', 'l-penetra') $$,
  'RS403', 'event is invite-only', 'fluxo público não cria nome novo em modo lista');

select lives_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     values ('20000000-0000-0000-0000-00000000000b', 'Ana', 'yes', 'o-ana') $$,
  'fluxo público continua criando confirmação no modo aberto');

select is((pg_temp.guest('o-ana')).companions_allowed, null::int,
  'modo aberto não tem cota de acompanhantes');
select is((pg_temp.guest('o-ana')).responded_by, 'guest',
  'confirmação pelo fluxo público fica como do convidado');

-- 3) resposta pelo convidado e pelo organizador -------------------------------

select lives_ok(
  $$ update public.guests set response = 'yes' where guest_token = 'l-maria' $$,
  'convidado confirma o próprio convite');
select is((pg_temp.guest('l-maria')).responded_by, 'guest', 'responded_by = guest');

select throws_ok(
  $$ update public.guests set companions_allowed = 5 where guest_token = 'l-maria' $$,
  '42501', null, 'fluxo público não aumenta a própria cota');

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');

select lives_ok(
  $$ update public.guests set response = 'yes' where guest_token = 'l-joao' $$,
  'organizador confirma no lugar do convidado');
select is((pg_temp.guest('l-joao')).responded_by, 'organizer', 'responded_by = organizer');

select lives_ok(
  $$ update public.guests set response = 'no' where guest_token = 'l-joao' $$,
  'organizador recusa no lugar do convidado');

-- 4) cota de acompanhantes ----------------------------------------------------

reset role;
set local role service_role;

select lives_ok(
  $$ insert into public.guests (event_id, main_guest_id, name, response, guest_token)
     values ('20000000-0000-0000-0000-00000000000a', (select id from public.guests where guest_token = 'l-maria'),
             'Acompanhante de Maria', 'yes', 'l-maria-1') $$,
  'convidada traz o acompanhante da cota');

select throws_ok(
  $$ insert into public.guests (event_id, main_guest_id, name, response, guest_token)
     values ('20000000-0000-0000-0000-00000000000a', (select id from public.guests where guest_token = 'l-maria'),
             'Mais um', 'yes', 'l-maria-2') $$,
  'RS422', 'companion limit reached', 'acompanhante além da cota é recusado');

select throws_ok(
  $$ insert into public.guests (event_id, main_guest_id, name, response, guest_token)
     select '20000000-0000-0000-0000-00000000000a', (select id from public.guests where guest_token = 'l-silva'),
            'Silva ' || i, 'yes', 'l-silva-' || i
       from generate_series(1, 4) i $$,
  'RS422', 'companion limit reached', 'grupo acima da cota é recusado inteiro');

select is(
  (select count(*)::int from public.guests
    where main_guest_id = (select id from public.guests where guest_token = 'l-silva')),
  0, 'grupo recusado não deixa ninguém gravado');

select lives_ok(
  $$ insert into public.guests (event_id, main_guest_id, name, response, guest_token)
     select '20000000-0000-0000-0000-00000000000a', (select id from public.guests where guest_token = 'l-silva'),
            'Silva ' || i, 'yes', 'l-silva-' || i
       from generate_series(1, 3) i $$,
  'grupo dentro da cota entra');

select throws_ok(
  $$ insert into public.guests (event_id, main_guest_id, name, response, guest_token)
     values ('20000000-0000-0000-0000-00000000000b', (select id from public.guests where guest_token = 'l-maria'),
             'Outro evento', 'yes', 'o-cruzado') $$,
  '23503', 'main guest not found in this event', 'acompanhante não aponta para titular de outro evento');

select throws_ok(
  $$ insert into public.guests (event_id, main_guest_id, name, response, guest_token)
     values ('20000000-0000-0000-0000-00000000000a', (select id from public.guests where guest_token = 'l-maria-1'),
             'Neto', 'yes', 'l-neto') $$,
  '23514', 'a companion cannot have companions', 'acompanhante não tem acompanhante');

-- modo aberto: titular e acompanhantes num insert só, sem cota (como hoje)
select lives_ok(
  $$ insert into public.guests (id, event_id, main_guest_id, name, response, guest_token) values
       ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000000b', null, 'Bia', 'yes', 'o-bia'),
       ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-000000000001', 'Bia +1', 'yes', 'o-bia-1'),
       ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-000000000001', 'Bia +2', 'yes', 'o-bia-2') $$,
  'modo aberto: grupo num insert só continua funcionando');

-- 5) revogação do QR ----------------------------------------------------------

insert into public.credentials (event_id, guest_id, qr_token)
select event_id, id, 'qr-' || guest_token from public.guests
 where guest_token in ('l-maria', 'l-maria-1', 'l-silva-1', 'l-silva-2', 'l-silva-3', 'o-ana', 'o-bia');

update public.guests set response = 'no' where guest_token = 'o-ana';
select is(pg_temp.cred_status('o-ana'), 'revoked',
  'modo aberto: quem desiste perde o QR');

update public.guests set response = 'yes' where guest_token = 'o-ana';
select is(pg_temp.cred_status('o-ana'), 'revoked',
  'reconfirmar não reativa o QR antigo (o app emite um novo)');

-- a Silva 1 já entrou na festa
update public.credentials set status = 'used', checked_in_at = now()
 where qr_token = 'qr-l-silva-1';

-- 6) cancelamento do convite ----------------------------------------------------

select throws_ok(
  $$ update public.guests set cancelled_at = now() where guest_token = 'l-silva' $$,
  '42501', null, 'fluxo público não cancela convite');

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');

select throws_ok(
  $$ update public.guests set companions_allowed = 2
      where guest_token = 'l-maria-1' $$,
  '23514', null, 'cota só existe no titular');

update public.guests set response = 'yes' where guest_token = 'l-silva';
select lives_ok(
  $$ update public.guests set cancelled_at = now() where guest_token = 'l-silva' $$,
  'organizador cancela o convite');

select is((pg_temp.guest('l-silva')).response, 'no', 'titular cancelado fica desconfirmado');
select is(
  (select count(*)::int from public.guests
    where main_guest_id = (select id from public.guests where guest_token = 'l-silva') and response = 'no'),
  3, 'acompanhantes do convite cancelado ficam desconfirmados');
select is(pg_temp.cred_status('l-silva-2'), 'revoked', 'QR do acompanhante é revogado');
select is(pg_temp.cred_status('l-silva-1'), 'used', 'quem já entrou continua como entrou');

reset role;
set local role service_role;

select throws_ok(
  $$ update public.guests set response = 'yes' where guest_token = 'l-silva' $$,
  'RS410', 'invite cancelled', 'convite cancelado não volta a confirmar pelo link');

select throws_ok(
  $$ update public.guests set response = 'yes' where guest_token = 'l-silva-3' $$,
  'RS410', 'invite cancelled', 'acompanhante de convite cancelado não volta a confirmar');

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');

select lives_ok(
  $$ update public.guests set cancelled_at = null where guest_token = 'l-silva';
     update public.guests set response = 'yes' where guest_token = 'l-silva' $$,
  'organizador reabre o convite e ele volta a confirmar');

-- 7) entrada manual na portaria ------------------------------------------------

reset role;
set local role service_role;

select is(
  public.checkin_manual((pg_temp.guest('l-maria')).id, 'link-l') ->> 'result',
  'manual_disabled', 'entrada manual desligada por padrão');
select is(
  public.checkin_search('link-l', 'mar') ->> 'result',
  'manual_disabled', 'busca por nome desligada por padrão');

reset role;
update public.events set allow_manual_checkin = true
 where id in ('20000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000b');
set local role service_role;

select is(public.checkin_search('link-l', 'ma') ->> 'result', 'query_too_short',
  'busca exige 3 letras');

select is(
  (select array_agg(g ->> 'name' order by g ->> 'name')
     from jsonb_array_elements(public.checkin_search('link-l', 'MAR') -> 'guests') g),
  array['Acompanhante de Maria', 'Maria'],
  'busca acha só quem tem credencial, sem diferenciar maiúsculas');

select is(
  public.checkin_search('link-o', 'maria') -> 'guests', '[]'::jsonb,
  'busca não acha convidados de outro evento');

select is(
  jsonb_array_length(public.checkin_search('link-l', 'silva') -> 'guests'), 1,
  'busca só devolve credencial ativa ou usada (revogadas ficam de fora)');

select is(
  public.checkin_manual((pg_temp.guest('l-maria')).id, 'link-l') ->> 'result',
  'valid', 'entrada manual libera quem está confirmado');
select is(
  (select checkin_method from public.credentials where qr_token = 'qr-l-maria'),
  'manual', 'entrada fica registrada como manual');
select is(
  public.checkin_manual((pg_temp.guest('l-maria')).id, 'link-l') ->> 'result',
  'already_used', 'a mesma pessoa não entra duas vezes');
select is(
  public.checkin_credential('qr-l-maria', 'link-l') ->> 'result',
  'already_used', 'nem pelo QR depois da entrada manual');

select is(
  public.checkin_manual((pg_temp.guest('l-joao')).id, 'link-l') ->> 'result',
  'not_confirmed', 'quem não está confirmado não entra');
select is(
  public.checkin_manual((pg_temp.guest('o-bia')).id, 'link-l') ->> 'result',
  'invalid', 'convidado de outro evento não entra pelo link deste');
select is(
  public.checkin_manual((pg_temp.guest('l-maria-1')).id, 'link-l-revogado') ->> 'result',
  'link_invalid', 'link de validador revogado não serve');

-- 8) funções fora da API ---------------------------------------------------------

reset role;
select ok(
  not has_function_privilege('anon', 'public.checkin_manual(uuid, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.checkin_manual(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.checkin_search(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.checkin_search(text, text)', 'execute'),
  'checkin_manual e checkin_search não são executáveis por anon/authenticated');

-- evento que era aberto e virou lista ------------------------------------------
-- quem confirmou pelo link aberto não tem cota; vale o padrão do evento

reset role;
insert into public.events (id, owner_id, title, event_date, public_token, invite_mode, default_companions) values
  ('20000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000d1', 'Virou lista', now(), 'inv-v', 'open', 1);
set local role service_role;
insert into public.guests (id, event_id, name, guest_token, response) values
  ('40000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-00000000000d', 'Antigo', 'g-antigo', 'yes');
reset role;
update public.events set invite_mode = 'list' where id = '20000000-0000-0000-0000-00000000000d';
set local role service_role;

select is(
  (select companions_allowed from public.guests where id = '40000000-0000-0000-0000-0000000000d1'),
  null, 'titular do link aberto continua sem cota gravada');
select lives_ok(
  $$ select public.respond_invite('40000000-0000-0000-0000-0000000000d1', 'yes', array['Um']) $$,
  'leva um acompanhante (padrão do evento = 1)');
select throws_ok(
  $$ select public.respond_invite('40000000-0000-0000-0000-0000000000d1', 'yes', array['Um', 'Dois']) $$,
  'RS422', 'companion limit reached', 'sem cota gravada, em modo lista vale o padrão do evento');

reset role;
select * from finish();
rollback;
