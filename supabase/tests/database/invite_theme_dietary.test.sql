-- Tema do convite e restrição alimentar
-- (migração 20261221003000_invite_theme_dietary.sql).

begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'dono-tema@test.local');

insert into public.events (id, owner_id, title, event_date, public_token, invite_mode, default_companions, max_people) values
  ('20000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f1', 'Tema', now() + interval '10 days', 'tema-l', 'list', 2, 10);

insert into public.guests (id, event_id, name, guest_token) values
  ('50000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Maria', 'td-maria');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create function pg_temp.dietary() returns text language sql as $$
  select coalesce(dietary_restrictions, '<null>') from public.guests
   where id = '50000000-0000-0000-0000-0000000000f1'
$$;

-- 1) padrões e tema -----------------------------------------------------------

select is((select theme || '/' || ask_dietary from public.events where id = '20000000-0000-0000-0000-0000000000f1'),
  'ameixa/false', 'evento novo: tema ameixa, sem pergunta de restrição');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');

select lives_ok(
  $$ update public.events set theme = 'marinho', ask_dietary = true where id = '20000000-0000-0000-0000-0000000000f1' $$,
  'organizador muda tema e liga a pergunta (grant por coluna)');
select throws_ok(
  $$ update public.events set theme = 'neon' where id = '20000000-0000-0000-0000-0000000000f1' $$,
  '23514', null, 'tema fora da lista é recusado');
select lives_ok(
  $$ insert into public.events (owner_id, title, event_date, public_token, theme, ask_dietary)
     values ('00000000-0000-0000-0000-0000000000f1', 'Outro', now(), 'tema-2', 'rosa', true) $$,
  'organizador cria evento já com tema e pergunta');

reset role;

-- 2) respond_invite com p_dietary (convidado, service_role) -------------------

set local role service_role;

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-0000000000f1', 'yes', array['Pedro'],
       p_dietary => '  vegetariana; Pedro sem glúten  ') $$,
  'convidada confirma com restrição');
select is(pg_temp.dietary(), 'vegetariana; Pedro sem glúten', 'restrição gravada no titular, sem espaços nas pontas');
select is((select count(*)::int from public.guests
            where main_guest_id = '50000000-0000-0000-0000-0000000000f1' and dietary_restrictions is not null),
  0, 'acompanhante não recebe cópia');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-0000000000f1', 'yes', array['Pedro']) $$,
  'resposta sem p_dietary (código antigo ou organizador)');
select is(pg_temp.dietary(), 'vegetariana; Pedro sem glúten', 'sem p_dietary mantém o que estava');

select lives_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-0000000000f1', 'yes', array['Pedro'], p_dietary => '') $$,
  'convidada apaga a restrição');
select is(pg_temp.dietary(), '<null>', 'texto vazio apaga');

select throws_ok(
  $$ select public.respond_invite('50000000-0000-0000-0000-0000000000f1', 'yes', '{}', p_dietary => repeat('x', 301)) $$,
  '23514', null, 'acima de 300 caracteres é recusado');

select * from finish();
rollback;
