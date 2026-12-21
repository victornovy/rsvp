-- Resposta do convite (respond_invite) e credencial só para confirmados
-- (migração 20261209000000_invite_list.sql, regras 8 e 9).

begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

-- fixtures -------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'dono@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'outro@test.local');

insert into public.events (id, owner_id, title, event_date, public_token, invite_mode, default_companions, anti_penetra, max_people) values
  ('20000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1', 'Lista', now(), 'resp-l', 'list', 2, true, 6);

insert into public.guests (id, event_id, name, guest_token) values
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000e1', 'Maria', 'r-maria'),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-0000000000e1', 'Joao', 'r-joao'),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-0000000000e1', 'Ana', 'r-ana');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create function pg_temp.party(p_main uuid) returns text language sql as $$
  select string_agg(name || ':' || response, ', ' order by name)
    from public.guests where main_guest_id = p_main
$$;

-- 1) convidado responde pelo link (service_role) ------------------------------

set local role service_role;

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Pedro']) $$,
  'convidada confirma com um acompanhante');
select is(
  (select response || '/' || responded_by from public.guests where id = '50000000-0000-0000-0000-000000000001'),
  'yes/guest', 'titular confirmado pelo convidado');
select is(pg_temp.party('50000000-0000-0000-0000-000000000001'), 'Pedro:yes', 'acompanhante criado');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Paulo', 'Lia']) $$,
  'convidada troca o nome e adiciona outro');
select is(pg_temp.party('50000000-0000-0000-0000-000000000001'), 'Lia:yes, Paulo:yes',
  'vaga existente é renomeada e uma nova é criada');

select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['A', 'B', 'C']) $$,
  'RS422', 'companion limit reached', 'acima da cota (2) é recusado');
select is(pg_temp.party('50000000-0000-0000-0000-000000000001'), 'Lia:yes, Paulo:yes',
  'recusa não muda nada');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Paulo']) $$,
  'convidada tira um acompanhante');
select is(pg_temp.party('50000000-0000-0000-0000-000000000001'), 'Lia:no, Paulo:yes',
  'vaga que sobra fica desconfirmada');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Paulo', 'Rita']) $$,
  'convidada volta a levar dois');
select is(pg_temp.party('50000000-0000-0000-0000-000000000001'), 'Paulo:yes, Rita:yes',
  'vaga desconfirmada é reaproveitada (a cota conta vagas, não pessoas)');

select is(
  (select count(*)::int from public.guests where main_guest_id = '50000000-0000-0000-0000-000000000001'),
  2, 'Rita ocupou a vaga da Lia em vez de criar outra');

select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['  ']) $$,
  '22023', 'invalid companion name', 'nome de acompanhante vazio é recusado');

select throws_ok(
  $$ select public.respond_invite((select id from public.guests where name = 'Paulo'), 'yes', '{}') $$,
  'P0002', 'invite not found', 'acompanhante não responde como convite');

select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'talvez', '{}') $$,
  '22023', 'invalid response', 'resposta inválida é recusada');

-- 2) lotação: tudo ou nada (max_people = 6; já há 3 confirmados) -------------

reset role;
update public.guests set companions_allowed = 5 where id = '50000000-0000-0000-0000-000000000003';
set local role service_role;

select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000003', 'yes', array['X', 'Y', 'Z']) $$,
  'RS409', 'event capacity reached', 'grupo de 4 não cabe nas 3 vagas restantes');
select is(
  (select response from public.guests where id = '50000000-0000-0000-0000-000000000003'),
  'pending', 'titular não fica confirmado se o grupo não coube');
select is(pg_temp.party('50000000-0000-0000-0000-000000000003'), null, 'nenhum acompanhante gravado');

-- 3) organizador responde no lugar do convidado --------------------------------

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000002', 'yes', '{}') $$,
  'organizador confirma o João');
select is(
  (select response || '/' || responded_by from public.guests where id = '50000000-0000-0000-0000-000000000002'),
  'yes/organizer', 'resposta registrada como do organizador');

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000002', 'no', '{}') $$,
  'P0002', 'invite not found', 'outro organizador não responde convite alheio (RLS)');

reset role;
set local role anon;
select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000002', 'no', '{}') $$,
  '42501', null, 'anon não chama respond_invite');

-- 3b) idade ---------------------------------------------------------------------

reset role;
set local role service_role;

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes',
       array['Paulo', 'Rita'], 34, array[8, 4]) $$,
  'convidada informa a própria idade e a dos acompanhantes');
select is(
  (select string_agg(name || ':' || coalesce(age::text, '-'), ', ' order by name)
     from public.guests
    where id = '50000000-0000-0000-0000-000000000001'
       or (main_guest_id = '50000000-0000-0000-0000-000000000001' and response = 'yes')),
  'Maria:34, Paulo:8, Rita:4', 'idades gravadas por pessoa');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Paulo', 'Rita']) $$,
  'responder de novo sem idades');
select is(
  (select string_agg(name || ':' || coalesce(age::text, '-'), ', ' order by name)
     from public.guests
    where id = '50000000-0000-0000-0000-000000000001'
       or (main_guest_id = '50000000-0000-0000-0000-000000000001' and response = 'yes')),
  'Maria:34, Paulo:8, Rita:4', 'sem idade informada, quem continua mantém a idade');

select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Paulo'], 200, array[8]) $$,
  '23514', null, 'idade fora da faixa é recusada');

-- 4) credencial só para confirmados -------------------------------------------

reset role;
set local role service_role;

select lives_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     select event_id, id, 'qr-' || guest_token from public.guests
      where event_id = '20000000-0000-0000-0000-0000000000e1' and response = 'yes' $$,
  'confirmados recebem credencial');

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-000000000003', 'qr-ana') $$,
  'RS412', 'guest not confirmed', 'pendente não recebe credencial');

select public.respond_invite('50000000-0000-0000-0000-000000000001', 'yes', array['Paulo', 'Bia']);
select is(
  (select string_agg(g.name || ':' || c.status, ', ' order by g.name, c.status)
     from public.credentials c join public.guests g on g.id = c.guest_id
    where g.main_guest_id = '50000000-0000-0000-0000-000000000001'),
  'Bia:revoked, Paulo:active',
  'trocar Rita por Bia revoga o QR da vaga (Paulo mantém o dele)');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-000000000001', 'no', '{}') $$,
  'convidada desiste');
select is(
  (select count(*)::int from public.credentials c join public.guests g on g.id = c.guest_id
    where (g.id = '50000000-0000-0000-0000-000000000001' or g.main_guest_id = '50000000-0000-0000-0000-000000000001')
      and c.status = 'active'),
  0, 'desistir revoga o QR da titular e dos acompanhantes');

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-000000000001', 'qr-maria-2') $$,
  'RS412', 'guest not confirmed', 'quem desistiu não ganha QR novo ao abrir a credencial');

select throws_ok(
  $$ update public.credentials set status = 'active' where qr_token = 'qr-r-maria' $$,
  'RS412', 'guest not confirmed', 'QR revogado não é reativado para quem desistiu');

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
update public.guests set cancelled_at = now() where id = '50000000-0000-0000-0000-000000000002';
reset role;
set local role service_role;

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-000000000002', 'qr-joao-2') $$,
  'RS412', 'guest not confirmed', 'convite cancelado não ganha QR novo');

select ok(
  not has_function_privilege('anon', 'public.respond_invite(uuid, text, text[], integer, integer[], text)', 'execute'),
  'respond_invite não é executável por anon');

select * from finish();
rollback;
