-- Colunas das calculadoras em events (migração 20261210000000_calc_snapshot.sql).
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000ca', 'calc@test.local');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000ca');

select lives_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, calc_snapshot, calc_origem)
     values ('00000000-0000-0000-0000-0000000000ca', 'Churrasco', now(),
             't-calc-ok', '{"v":1,"t":"churrasco","i":{"homens":10}}', 'calc-churrasco') $$,
  'organizador cria evento com o cálculo');

select throws_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, calc_origem)
     values ('00000000-0000-0000-0000-0000000000ca', 'x', now(), 't-calc-origem', 'https://evil') $$,
  '23514', null, 'calc_origem fora do formato é recusado');

select throws_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, calc_snapshot)
     values ('00000000-0000-0000-0000-0000000000ca', 'x', now(), 't-calc-arr', '[1,2,3]') $$,
  '23514', null, 'calc_snapshot precisa ser objeto');

select throws_ok(
  format($$ insert into public.events (owner_id, title, event_date, public_token, calc_snapshot)
     values ('00000000-0000-0000-0000-0000000000ca', 'x', now(), 't-calc-big', %L) $$,
     jsonb_build_object('v', 1, 'lixo', (select string_agg(md5(i::text), '') from generate_series(1, 300) i))),
  '23514', null, 'calc_snapshot grande demais é recusado');

select throws_ok(
  $$ update public.events set calc_origem = 'calc-bebidas'
      where public_token = 't-calc-ok' $$,
  '42501', null, 'organizador não altera calc_origem depois de criado');

select is(
  (select calc_snapshot->>'t' from public.events where public_token = 't-calc-ok'),
  'churrasco', 'organizador lê o próprio snapshot');

reset role;
select * from finish();
rollback;
