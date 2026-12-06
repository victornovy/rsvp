-- Funil de venda (migração 20261208000000_funnel_events.sql): o
-- organizador grava só em nome próprio e em eventos dele, lê só o dele, não
-- altera nem apaga, e há limite de volume.

begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'funil-a@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'funil-b@test.local');
insert into public.events (id, owner_id, title, event_date, public_token) values
  ('50000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f1', 'A', now(), 'funil-a'),
  ('50000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f2', 'B', now(), 'funil-b');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

set local role anon;
select throws_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values ('50000000-0000-0000-0000-0000000000f1', 'remove_ads', 'shown', 'copy_link') $$,
  '42501', null, 'anon não grava no funil');
reset role;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');

select lives_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values ('50000000-0000-0000-0000-0000000000f1', 'remove_ads', 'shown', 'copy_link') $$,
  'dono grava etapa no próprio evento');

select is(
  (select owner_id from public.funnel_events limit 1),
  '00000000-0000-0000-0000-0000000000f1'::uuid, 'owner_id vem do JWT');

select lives_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values (null, 'scale', 'shown', 'event_form') $$,
  'formulário de criação grava sem evento');

select throws_ok(
  $$ insert into public.funnel_events (owner_id, addon, step, placement)
     values ('00000000-0000-0000-0000-0000000000f2', 'scale', 'shown', 'event_form') $$,
  '42501', null, 'não grava em nome de outro organizador');

select throws_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values ('50000000-0000-0000-0000-0000000000f2', 'remove_ads', 'dismissed', 'copy_link') $$,
  '42501', null, 'não grava no evento de outro organizador');

select throws_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values ('50000000-0000-0000-0000-0000000000f1', 'custom_domain', 'shown', 'plan_panel') $$,
  '23514', null, 'add-on fora de venda é recusado');

select throws_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values ('50000000-0000-0000-0000-0000000000f1', 'whatsapp', 'paid', 'plan_panel') $$,
  '23514', null, 'etapa desconhecida é recusada (pagamento não se grava aqui)');

select throws_ok(
  $$ update public.funnel_events set step = 'dismissed' $$,
  '42501', null, 'dono não altera etapas');

select throws_ok(
  $$ delete from public.funnel_events $$,
  '42501', null, 'dono não apaga etapas');
reset role;

-- O outro organizador não vê as etapas de A.
insert into public.funnel_events (owner_id, event_id, addon, step, placement)
  values ('00000000-0000-0000-0000-0000000000f2', '50000000-0000-0000-0000-0000000000f2',
          'whatsapp', 'shown', 'whatsapp_section');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select is((select count(*)::int from public.funnel_events), 1, 'cada organizador lê só o seu');

-- Limite de volume: 60 por minuto por organizador.
select lives_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     select '50000000-0000-0000-0000-0000000000f2', 'whatsapp', 'shown', 'whatsapp_section'
       from generate_series(1, 59) $$,
  'uso normal passa');
select throws_ok(
  $$ insert into public.funnel_events (event_id, addon, step, placement)
     values ('50000000-0000-0000-0000-0000000000f2', 'whatsapp', 'shown', 'whatsapp_section') $$,
  'RS429', 'funnel events rate limit', 'acima de 60 por minuto é recusado');
reset role;

select ok(
  not has_function_privilege('authenticated', 'public.enforce_funnel_events_rate()', 'execute'),
  'função do trigger não é chamável pela API');

select * from finish();
rollback;
