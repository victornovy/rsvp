-- Checkout e add-ons (migração 20261207000000_checkout_hardening.sql):
-- só a service_role escreve pagamentos e add-ons; o dono só lê os do
-- próprio evento; um pagamento ativa no máximo um add-on.
--
-- A lógica do webhook (valor, idempotência, estorno) vive em
-- apps/app/src/lib/payment-notifications.ts.

begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'dono@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'outro@test.local');
insert into public.events (id, owner_id, title, event_date, public_token)
  values ('50000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1', 'x', now(), 't-e1');
insert into public.payments (id, checkout_id, event_id, addon, people_limit, amount_cents)
  values ('60000000-0000-0000-0000-0000000000e1', '60000000-0000-0000-0000-0000000000e1',
          '50000000-0000-0000-0000-0000000000e1', 'scale', 100, 4990);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- dono ----------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');

select is((select count(*)::int from public.payments), 1, 'dono lê o pagamento do próprio evento');

select throws_ok(
  $$ insert into public.payments (event_id, addon, amount_cents)
     values ('50000000-0000-0000-0000-0000000000e1', 'scale', 1) $$,
  '42501', null, 'dono não cria pagamento');

update public.payments set status = 'approved';
reset role;
select is((select status from public.payments where id = '60000000-0000-0000-0000-0000000000e1'),
  'pending', 'dono não aprova o próprio pagamento');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
select throws_ok(
  $$ insert into public.event_addons (event_id, addon, people_limit, status)
     values ('50000000-0000-0000-0000-0000000000e1', 'scale', 500, 'active') $$,
  '42501', null, 'dono não ativa add-on');

-- outro organizador ---------------------------------------------------------
reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select is((select count(*)::int from public.payments), 0, 'outro organizador não vê pagamentos alheios');

-- anon ----------------------------------------------------------------------
reset role;
set local role anon;
select is((select count(*)::int from public.payments), 0, 'anon não vê pagamentos');

-- service_role --------------------------------------------------------------
reset role;
set local role service_role;

select lives_ok(
  $$ insert into public.event_addons (event_id, addon, people_limit, status, payment_id)
     values ('50000000-0000-0000-0000-0000000000e1', 'scale', 100, 'active',
             '60000000-0000-0000-0000-0000000000e1') $$,
  'service_role ativa add-on ligado ao pagamento');

select throws_ok(
  $$ insert into public.event_addons (event_id, addon, people_limit, status, payment_id)
     values ('50000000-0000-0000-0000-0000000000e1', 'scale', 100, 'active',
             '60000000-0000-0000-0000-0000000000e1') $$,
  '23505', null, 'um pagamento ativa no máximo um add-on');

select lives_ok(
  $$ insert into public.event_addons (event_id, addon, status)
     values ('50000000-0000-0000-0000-0000000000e1', 'remove_ads', 'active'),
            ('50000000-0000-0000-0000-0000000000e1', 'whatsapp', 'active') $$,
  'add-ons sem pagamento (payment_id nulo) não conflitam');

select lives_ok(
  $$ insert into public.payments (checkout_id, event_id, addon, people_limit, amount_cents, provider_payment_id, status)
     values ('60000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e1',
             'scale', 100, 4990, 'mp-2', 'rejected') $$,
  'segunda tentativa fica ligada ao mesmo checkout');

select throws_ok(
  $$ insert into public.payments (checkout_id, event_id, addon, amount_cents, provider_payment_id)
     values ('60000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e1',
             'scale', 4990, 'mp-2') $$,
  '23505', null, 'o mesmo pagamento do Mercado Pago não é gravado duas vezes');

select * from finish();
rollback;
