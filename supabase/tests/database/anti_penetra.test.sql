-- Motor anti-penetra na portaria: checkin_credential (QR), checkin_manual e
-- checkin_search. A corrida de duas leituras do mesmo QR ao mesmo tempo fica
-- em db-integration.sh (precisa de duas sessões).

begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'dono-portaria@test.local');

insert into public.events (id, owner_id, title, event_date, public_token, anti_penetra, allow_manual_checkin) values
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'Festa', now(), 'ap-festa', true, true),
  ('20000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Outra', now(), 'ap-outra', true, false);

insert into public.guests (id, event_id, name, guest_token, response) values
  ('50000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 'Ana Souza', 'ap-ana', 'yes'),
  ('50000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000a1', 'Bruno Souza', 'ap-bruno', 'yes'),
  ('50000000-0000-0000-0000-0000000000a3', '20000000-0000-0000-0000-0000000000a1', 'Carla Souza', 'ap-carla', 'yes'),
  ('50000000-0000-0000-0000-0000000000a4', '20000000-0000-0000-0000-0000000000a1', 'Davi Souza', 'ap-davi', 'no'),
  ('50000000-0000-0000-0000-0000000000a5', '20000000-0000-0000-0000-0000000000a2', 'Edu Souza', 'ap-edu', 'yes');

insert into public.credentials (event_id, guest_id, qr_token) values
  ('20000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a1', 'qr-ana'),
  ('20000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a2', 'qr-bruno'),
  ('20000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a3', 'qr-carla'),
  ('20000000-0000-0000-0000-0000000000a2', '50000000-0000-0000-0000-0000000000a5', 'qr-edu');

insert into public.access_links (event_id, token, kind, revoked, expires_at) values
  ('20000000-0000-0000-0000-0000000000a1', 'link-ok', 'validator', false, null),
  ('20000000-0000-0000-0000-0000000000a1', 'link-revogado', 'validator', true, null),
  ('20000000-0000-0000-0000-0000000000a1', 'link-vencido', 'validator', false, now() - interval '1 minute'),
  ('20000000-0000-0000-0000-0000000000a2', 'link-outra', 'validator', false, null);

set local role service_role;

-- 1) QR válido entra uma vez -------------------------------------------------

select is(public.checkin_credential('qr-ana', 'link-ok'),
  '{"result": "valid", "guest_name": "Ana Souza"}'::jsonb,
  'QR ativo: entrada liberada com o nome da pessoa');

select is(
  (select row(status, checked_in_by, checked_in_at is not null, checkin_method)::text
     from public.credentials where qr_token = 'qr-ana'),
  row('used', 'link-ok', true, 'qr')::text,
  'a credencial fica usada, com hora, link e método');

select is(public.checkin_credential('qr-ana', 'link-ok') ->> 'result', 'already_used',
  'o mesmo QR de novo: já usado');

select ok(public.checkin_credential('qr-ana', 'link-ok') ? 'checked_in_at',
  'já usado informa a hora da primeira entrada');

-- 2) QR que não vale ---------------------------------------------------------

select is(public.checkin_credential('nao-existe', 'link-ok') ->> 'result', 'invalid',
  'QR desconhecido: inválido');

select is(public.checkin_credential('qr-edu', 'link-ok') ->> 'result', 'invalid',
  'QR de outro evento: inválido');

select is((select status from public.credentials where qr_token = 'qr-edu'), 'active',
  'e o QR do outro evento não é consumido');

reset role;
update public.credentials set status = 'revoked' where qr_token = 'qr-bruno';
set local role service_role;

select is(public.checkin_credential('qr-bruno', 'link-ok') ->> 'result', 'invalid',
  'QR revogado: inválido');

-- 3) link da portaria --------------------------------------------------------

select is(public.checkin_credential('qr-carla', 'link-revogado') ->> 'result', 'link_invalid',
  'link revogado não valida');

select is(public.checkin_credential('qr-carla', 'link-vencido') ->> 'result', 'link_invalid',
  'link vencido não valida');

select is(public.checkin_credential('qr-carla', 'nao-existe') ->> 'result', 'link_invalid',
  'link inexistente não valida');

select is((select status from public.credentials where qr_token = 'qr-carla'), 'active',
  'link inválido não consome o QR');

-- 4) desconfirmar revoga o QR ------------------------------------------------

reset role;
update public.guests set response = 'no' where id = '50000000-0000-0000-0000-0000000000a3';
set local role service_role;

select is(public.checkin_credential('qr-carla', 'link-ok') ->> 'result', 'invalid',
  'quem desconfirmou não entra com o QR antigo');

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a4', 'qr-davi') $$,
  'RS412', null, 'quem não confirmou não ganha QR');

-- 5) credencial usada é definitiva -------------------------------------------

select throws_ok(
  $$ update public.credentials set status = 'revoked' where qr_token = 'qr-ana' $$,
  'RS423', null, 'credencial usada não pode ser revogada (nem pela service role)');

reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select throws_ok(
  $$ update public.credentials set status = 'revoked' where qr_token = 'qr-ana' $$,
  'RS423', null, 'nem pelo organizador (revogar/reemitir no painel)');

reset role;
set local role service_role;

select throws_ok(
  $$ insert into public.credentials (event_id, guest_id, qr_token)
     values ('20000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a1', 'qr-ana-2') $$,
  '23505', null, 'e quem já entrou não ganha um QR novo');

-- 6) entrada manual ----------------------------------------------------------

select is(public.checkin_manual('50000000-0000-0000-0000-0000000000a1', 'link-ok') ->> 'result', 'already_used',
  'manual depois do QR: já usado (uma entrada por pessoa)');

reset role;
update public.credentials set status = 'active'
 where qr_token = 'qr-bruno';
set local role service_role;

select is(public.checkin_manual('50000000-0000-0000-0000-0000000000a2', 'link-ok'),
  '{"result": "valid", "guest_name": "Bruno Souza"}'::jsonb,
  'manual com credencial ativa: entrada liberada');

select is(public.checkin_credential('qr-bruno', 'link-ok') ->> 'result', 'already_used',
  'QR depois da entrada manual: já usado');

select is(public.checkin_manual('50000000-0000-0000-0000-0000000000a5', 'link-ok') ->> 'result', 'invalid',
  'manual de convidado de outro evento: inválido');

select is(public.checkin_manual('50000000-0000-0000-0000-0000000000a5', 'link-outra') ->> 'result', 'manual_disabled',
  'manual com a opção desligada no evento: recusado');

-- 7) busca por nome ----------------------------------------------------------

select is(
  (select array_agg(g ->> 'name' order by g ->> 'name')
     from jsonb_array_elements(public.checkin_search('link-ok', 'souza') -> 'guests') g),
  array['Ana Souza', 'Bruno Souza'],
  'busca só traz quem tem credencial válida neste evento');

select is(public.checkin_search('link-ok', 'so') ->> 'result', 'query_too_short',
  'busca exige 3 letras');

select * from finish();
rollback;
