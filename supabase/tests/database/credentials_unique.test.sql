-- Uma credencial válida (ativa ou usada) por pessoa
-- (migração 20261219031117_credentials_one_valid.sql).

begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'dono-cred@test.local');

insert into public.events (id, owner_id, title, event_date, public_token, anti_penetra) values
  ('20000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f1', 'QR', now(), 'cred-u', true);

insert into public.guests (id, event_id, name, guest_token, response) values
  ('50000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Bia', 'cred-bia', 'yes');

set local role service_role;

select lives_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000f1', '50000000-0000-0000-0000-0000000000f1', 'qr-1') $$,
  'primeira credencial é criada');

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000f1', '50000000-0000-0000-0000-0000000000f1', 'qr-2') $$,
  '23505', null, 'segunda credencial ativa para a mesma pessoa é recusada');

update public.credentials set status = 'used' where qr_token = 'qr-1';

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000f1', '50000000-0000-0000-0000-0000000000f1', 'qr-3') $$,
  '23505', null, 'quem já entrou (credencial usada) não ganha outra');

update public.credentials set status = 'revoked' where qr_token = 'qr-1';

select lives_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000f1', '50000000-0000-0000-0000-0000000000f1', 'qr-4') $$,
  'reemissão: depois de revogar, uma nova é criada');

select is(
  (select count(*)::int from public.credentials
    where guest_id = '50000000-0000-0000-0000-0000000000f1' and status <> 'revoked'),
  1, 'fica uma única credencial válida');

select throws_ok(
  $$ update public.credentials set status = 'active' where qr_token = 'qr-1' $$,
  '23505', null, 'reativar uma revogada com outra válida existente é recusado');

select * from finish();
rollback;
