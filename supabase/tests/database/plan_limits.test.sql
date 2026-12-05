-- Limite do plano grátis, permissões por coluna em events e lotação em guests
-- (migração 20261206000000_enforce_people_limit.sql).
--
-- Roda com `supabase test db` (pgTAP), local e no CI. Tudo dentro de uma
-- transação desfeita no fim. Para agir como o organizador logado pela API
-- REST, troca o papel para `authenticated` e preenche os claims do JWT que
-- `auth.uid()` lê; `reset role` volta para o superusuário.
--
-- A concorrência (duas confirmações na última vaga) precisa de duas sessões
-- e fica em supabase/tests/db-integration.sh.

begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- fixtures -------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'dono@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'outro@test.local');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- 1) permissões por coluna -------------------------------------------------

set local role anon;
select throws_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token)
     values ('00000000-0000-0000-0000-00000000000a', 'x', now(), 't-anon') $$,
  '42501', null, 'anon não insere eventos');
reset role;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select throws_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, is_paid)
     values (auth.uid(), 'x', now(), 't-paid', true) $$,
  '42501', null, 'dono não cria evento já marcado como pago');

select lives_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, max_people)
     values (auth.uid(), 'Festa', now(), 't-1', 25) $$,
  'dono cria evento com 25 pessoas');

-- `id` não está no grant de insert (o app nunca o envia); fixamos um id
-- conhecido como superusuário para os testes seguintes.
reset role;
update public.events set id = '10000000-0000-0000-0000-000000000001' where public_token = 't-1';
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select throws_ok(
  $$ update public.events set is_paid = true where id = '10000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'dono não marca is_paid');

select throws_ok(
  $$ update public.events set public_token = 'outro' where id = '10000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'dono não troca public_token');

select throws_ok(
  $$ update public.events set owner_id = '00000000-0000-0000-0000-00000000000b'
     where id = '10000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'dono não transfere o evento');

select lives_ok(
  $$ update public.events
        set title = 'Festa 2', description = 'd', location = 'l', image_url = null,
            event_date = now(), anti_penetra = true, whatsapp_message_template = 'oi',
            status = 'active'
      where id = '10000000-0000-0000-0000-000000000001' $$,
  'dono edita todas as colunas do formulário');

-- 2) teto do plano em events -------------------------------------------------

select throws_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, max_people)
     values (auth.uid(), 'x', now(), 't-26', 26) $$,
  'RS402', 'max_people above plan limit', 'evento novo não passa de 25');

select throws_ok(
  $$ update public.events set max_people = 300 where id = '10000000-0000-0000-0000-000000000001' $$,
  'RS402', 'max_people above plan limit', 'sem add-on não sobe para 300');

select lives_ok(
  $$ update public.events set max_people = 3 where id = '10000000-0000-0000-0000-000000000001' $$,
  'reduzir é permitido');

select throws_ok(
  $$ select public.event_people_cap('10000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'event_people_cap não é chamável pela API');

-- Outro organizador: o RLS faz o update não achar a linha.
reset role;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
update public.events set title = 'invadido' where id = '10000000-0000-0000-0000-000000000001';
reset role;
select is(
  (select title from public.events where id = '10000000-0000-0000-0000-000000000001'),
  'Festa 2', 'outro organizador não edita o evento');

-- 3) lotação em guests (max_people = 3) ------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select throws_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     select '10000000-0000-0000-0000-000000000001', 'g' || i, 'yes', 'g-' || i
       from generate_series(1, 4) i $$,
  'RS409', 'event capacity reached', 'grupo de 4 não cabe em 3 vagas');

select is(
  (select count(*)::int from public.guests where event_id = '10000000-0000-0000-0000-000000000001'),
  0, 'grupo recusado não deixa ninguém gravado');

select lives_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     select '10000000-0000-0000-0000-000000000001', 'g' || i, 'yes', 'g-' || i
       from generate_series(1, 3) i $$,
  'grupo de 3 cabe em 3 vagas');

select lives_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     values ('10000000-0000-0000-0000-000000000001', 'p', 'pending', 'g-p') $$,
  'pendente não ocupa vaga');

select throws_ok(
  $$ update public.guests set response = 'yes' where guest_token = 'g-p' $$,
  'RS409', 'event capacity reached', 'pendente não vira confirmado com evento cheio');

select lives_ok(
  $$ update public.guests set name = 'g1 editado' where guest_token = 'g-1' $$,
  'confirmado pode ser editado com evento cheio');

select lives_ok(
  $$ update public.guests set response = 'no' where guest_token = 'g-1' $$,
  'confirmado pode desistir');

select lives_ok(
  $$ update public.guests set response = 'yes' where guest_token = 'g-p' $$,
  'vaga liberada pode ser ocupada');

-- 4) add-on scale (escrito pela service_role, como o webhook) ---------------

reset role;
set local role service_role;

select lives_ok(
  $$ insert into public.event_addons (event_id, addon, people_limit, status)
     values ('10000000-0000-0000-0000-000000000001', 'scale', 50, 'active');
     update public.events set max_people = 50, is_paid = true
      where id = '10000000-0000-0000-0000-000000000001' $$,
  'service_role ativa add-on, sobe max_people e marca is_paid');

select is(public.event_people_cap('10000000-0000-0000-0000-000000000001'), 50,
  'teto passa a ser o do add-on');

reset role;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select lives_ok(
  $$ update public.events set max_people = 40 where id = '10000000-0000-0000-0000-000000000001' $$,
  'com add-on, dono escolhe valor abaixo do teto');

select lives_ok(
  $$ update public.events set max_people = 50 where id = '10000000-0000-0000-0000-000000000001' $$,
  'com add-on, dono sobe até o teto');

select throws_ok(
  $$ update public.events set max_people = 51 where id = '10000000-0000-0000-0000-000000000001' $$,
  'RS402', 'max_people above plan limit', 'com add-on, não passa do teto');

-- 5) add-on cancelado: max_people fica acima do teto ------------------------

reset role;
update public.event_addons set status = 'cancelled'
 where event_id = '10000000-0000-0000-0000-000000000001';

select is(public.event_people_cap('10000000-0000-0000-0000-000000000001'), 25,
  'sem add-on ativo o teto volta para 25');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

select lives_ok(
  $$ update public.events set title = 'Festa 3', max_people = 50
      where id = '10000000-0000-0000-0000-000000000001' $$,
  'dono edita o evento mantendo o max_people herdado');

select throws_ok(
  $$ update public.events set max_people = 51 where id = '10000000-0000-0000-0000-000000000001' $$,
  'RS402', 'max_people above plan limit', 'mas não sobe mais');

-- Lotação efetiva = menor entre max_people (50) e teto (25). Já há 3
-- confirmados: cabem mais 22, inclusive vindo da service_role.
reset role;
set local role service_role;

select throws_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     select '10000000-0000-0000-0000-000000000001', 's' || i, 'yes', 's-' || i
       from generate_series(1, 23) i $$,
  'RS409', 'event capacity reached', 'service_role também respeita a lotação efetiva');

select lives_ok(
  $$ insert into public.guests (event_id, name, response, guest_token)
     select '10000000-0000-0000-0000-000000000001', 's' || i, 'yes', 's-' || i
       from generate_series(1, 22) i $$,
  'service_role preenche até a lotação efetiva');

reset role;
select is(
  (select count(*)::int from public.guests
    where event_id = '10000000-0000-0000-0000-000000000001' and response = 'yes'),
  25, 'evento termina com exatamente 25 confirmados');

-- 6) funções security definer fora da API -----------------------------------

select ok(
  not has_function_privilege('anon', 'public.checkin_credential(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.checkin_credential(text, text)', 'execute'),
  'checkin_credential não é executável por anon/authenticated');

select * from finish();
rollback;
