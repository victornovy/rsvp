#!/usr/bin/env bash
# Testes de banco que o pgTAP (supabase/tests/database) não cobre por rodar
# numa única sessão/transação:
#
#   1. FREE_PEOPLE_LIMIT em packages/pricing é o mesmo teto grátis do SQL
#      (event_people_cap / enforce_event_plan_limits).
#   2. Duas confirmações simultâneas na última vaga: a segunda espera a
#      primeira (trava da linha do evento) e é recusada com RS409.
#   3. As listas do funil em apps/app/src/lib/funnel.ts (placements e etapas)
#      cabem nos `check` de public.funnel_events. 3b: os temas do convite
#      (apps/app/src/lib/event-themes.ts) são os do `check` de events.theme.
#   4. Dois acompanhantes simultâneos na última vaga da cota de um convite
#      (modo lista): o segundo espera o primeiro (trava do titular) e é
#      recusado com RS422.
#   5. Duas portarias lendo o mesmo QR ao mesmo tempo (anti-penetra): só uma
#      libera a entrada; a outra espera e recebe "já usado".
#   0. Nenhuma migração repete o número de versão de outra (o banco local
#      aceita, mas o `db push` de produção falha no meio do deploy).
#
# Precisa do banco local no ar (`supabase db start`). Grava fixtures de
# verdade (commit) e apaga tudo no fim.
#
#   DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
#     supabase/tests/db-integration.sh
set -euo pipefail

DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
USER_ID="00000000-0000-0000-0000-0000000000c1"
EVENT_ID="30000000-0000-0000-0000-0000000000c1"

psql_q() { psql "$DB_URL" -X -v ON_ERROR_STOP=1 -qtA "$@"; }

# 0) versões de migração únicas -----------------------------------------------

dup_versions="$(ls "$ROOT/supabase/migrations" | sed -nE 's/^([0-9]+)_.*\.sql$/\1/p' | sort | uniq -d)"
if [ -n "$dup_versions" ]; then
  echo "FALHOU: migrações com a mesma versão: $dup_versions (renomeie a mais nova)" >&2
  exit 1
fi
echo "ok 0 - versões de migração únicas"

cleanup() {
  psql_q -c "delete from auth.users where id = '$USER_ID'" >/dev/null 2>&1 || true
}
trap cleanup EXIT

fail() { echo "FALHOU: $*" >&2; exit 1; }

# 1) limite grátis igual no TypeScript e no SQL ------------------------------

ts_limit="$(sed -nE 's/^export const FREE_PEOPLE_LIMIT = ([0-9]+);.*/\1/p' \
  "$ROOT/packages/pricing/src/index.ts")"
[ -n "$ts_limit" ] || fail "FREE_PEOPLE_LIMIT não encontrado em packages/pricing/src/index.ts"

cleanup
psql_q <<SQL >/dev/null
insert into auth.users (id, email) values ('$USER_ID', 'race@test.local');
insert into public.events (id, owner_id, title, event_date, public_token, max_people)
  values ('$EVENT_ID', '$USER_ID', 'race', now(), 'race-$EVENT_ID', 1);
SQL

sql_limit="$(psql_q -c "select public.event_people_cap('$EVENT_ID')")"
[ "$ts_limit" = "$sql_limit" ] \
  || fail "FREE_PEOPLE_LIMIT ($ts_limit) diverge do teto no SQL ($sql_limit)"

over_limit="$(psql_q <<SQL 2>&1 || true
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"$USER_ID","role":"authenticated"}', false);
insert into public.events (owner_id, title, event_date, public_token, max_people)
  values ('$USER_ID', 'x', now(), 'race-over', $((ts_limit + 1)));
SQL
)"
grep -q "max_people above plan limit" <<<"$over_limit" \
  || fail "evento com $((ts_limit + 1)) pessoas deveria ser recusado no SQL; saída: $over_limit"
echo "ok 1 - limite grátis igual no TypeScript e no SQL ($ts_limit)"

# 2) corrida na última vaga (max_people = 1) ---------------------------------

# Sessão A confirma e segura a transação aberta por 2s.
psql_q <<SQL >/dev/null &
set role service_role;
begin;
insert into public.guests (event_id, name, response, guest_token)
  values ('$EVENT_ID', 'A', 'yes', 'race-a');
select pg_sleep(2);
commit;
SQL
session_a=$!

sleep 0.5

# Sessão B tenta a mesma vaga enquanto A ainda não commitou.
start=$(date +%s%N)
session_b="$(psql_q <<SQL 2>&1 || true
set role service_role;
insert into public.guests (event_id, name, response, guest_token)
  values ('$EVENT_ID', 'B', 'yes', 'race-b');
SQL
)"
waited_ms=$(( ($(date +%s%N) - start) / 1000000 ))
wait "$session_a"

grep -q "event capacity reached" <<<"$session_b" \
  || fail "a segunda confirmação deveria ser recusada; saída: $session_b"
[ "$waited_ms" -ge 1000 ] \
  || fail "a segunda confirmação deveria esperar a primeira (esperou ${waited_ms}ms)"

confirmed="$(psql_q -c "select count(*) from public.guests where event_id = '$EVENT_ID' and response = 'yes'")"
[ "$confirmed" = "1" ] || fail "esperava 1 confirmado, há $confirmed"
echo "ok 2 - confirmações simultâneas na última vaga: só uma entra (B esperou ${waited_ms}ms)"

# 3) listas do funil iguais no TypeScript e no SQL ---------------------------

funnel_ts="$ROOT/apps/app/src/lib/funnel.ts"
checks="$(psql_q -c "select string_agg(pg_get_constraintdef(oid), ' ') from pg_constraint where conrelid = 'public.funnel_events'::regclass and contype = 'c'")"
for list in FUNNEL_PLACEMENTS CLIENT_FUNNEL_STEPS; do
  values="$(sed -n "/export const $list = \[/,/\]/p" "$funnel_ts" | grep -oE '"[^"]+"' | tr -d '"')"
  [ -n "$values" ] || fail "$list não encontrada em $funnel_ts"
  for v in $values; do
    grep -q "'$v'" <<<"$checks" || fail "$list: '$v' não é aceito por public.funnel_events"
  done
done
echo "ok 3 - placements e etapas do funil aceitos pelo banco"

# 3b) temas do convite iguais no TypeScript e no `check` de events.theme -----

themes_ts="$(sed -nE 's/^  ([a-z]+): \{ label:.*/\1/p' "$ROOT/apps/app/src/lib/event-themes.ts" | sort)"
[ -n "$themes_ts" ] || fail "EVENT_THEMES não encontrado em apps/app/src/lib/event-themes.ts"
themes_sql="$(psql_q -c "select pg_get_constraintdef(oid) from pg_constraint where conname = 'events_theme_check'" | grep -oE "'[a-z]+'" | tr -d "'" | sort)"
[ "$themes_ts" = "$themes_sql" ] || fail "temas divergem: TS [$(echo $themes_ts)] x SQL [$(echo $themes_sql)]"
echo "ok 3b - temas do convite iguais no TypeScript e no banco"

# 4) corrida na cota de acompanhantes (modo lista, cota 1) --------------------

LIST_EVENT_ID="30000000-0000-0000-0000-0000000000c2"
MAIN_ID="40000000-0000-0000-0000-0000000000c2"
psql_q <<SQL >/dev/null
insert into public.events (id, owner_id, title, event_date, public_token, max_people, invite_mode)
  values ('$LIST_EVENT_ID', '$USER_ID', 'race-list', now(), 'race-$LIST_EVENT_ID', 10, 'list');
insert into public.guests (id, event_id, name, response, guest_token, companions_allowed)
  values ('$MAIN_ID', '$LIST_EVENT_ID', 'Titular', 'yes', 'race-main', 1);
SQL

psql_q <<SQL >/dev/null &
set role service_role;
begin;
insert into public.guests (event_id, main_guest_id, name, response, guest_token)
  values ('$LIST_EVENT_ID', '$MAIN_ID', 'C1', 'yes', 'race-c1');
select pg_sleep(2);
commit;
SQL
session_a=$!

sleep 0.5

start=$(date +%s%N)
session_b="$(psql_q <<SQL 2>&1 || true
set role service_role;
insert into public.guests (event_id, main_guest_id, name, response, guest_token)
  values ('$LIST_EVENT_ID', '$MAIN_ID', 'C2', 'yes', 'race-c2');
SQL
)"
waited_ms=$(( ($(date +%s%N) - start) / 1000000 ))
wait "$session_a"

grep -q "companion limit reached" <<<"$session_b" \
  || fail "o segundo acompanhante deveria ser recusado; saída: $session_b"
[ "$waited_ms" -ge 1000 ] \
  || fail "o segundo acompanhante deveria esperar o primeiro (esperou ${waited_ms}ms)"

companions="$(psql_q -c "select count(*) from public.guests where main_guest_id = '$MAIN_ID'")"
[ "$companions" = "1" ] || fail "esperava 1 acompanhante, há $companions"
echo "ok 4 - acompanhantes simultâneos na última vaga da cota: só um entra (o segundo esperou ${waited_ms}ms)"

# 5) mesmo QR lido em duas portarias ao mesmo tempo ---------------------------

QR_EVENT_ID="30000000-0000-0000-0000-0000000000c3"
QR_GUEST_ID="40000000-0000-0000-0000-0000000000c3"
psql_q <<SQL >/dev/null
insert into public.events (id, owner_id, title, event_date, public_token, max_people, anti_penetra)
  values ('$QR_EVENT_ID', '$USER_ID', 'race-qr', now(), 'race-$QR_EVENT_ID', 10, true);
insert into public.guests (id, event_id, name, response, guest_token)
  values ('$QR_GUEST_ID', '$QR_EVENT_ID', 'Penetra', 'yes', 'race-qr-guest');
insert into public.credentials (event_id, guest_id, qr_token)
  values ('$QR_EVENT_ID', '$QR_GUEST_ID', 'race-qr-token');
insert into public.access_links (event_id, token) values
  ('$QR_EVENT_ID', 'race-door-1'), ('$QR_EVENT_ID', 'race-door-2');
SQL

# Portaria 1 lê o QR e segura a transação aberta por 2s.
door_1_out="$(mktemp)"
psql_q <<SQL >"$door_1_out" &
set role service_role;
begin;
select public.checkin_credential('race-qr-token', 'race-door-1') ->> 'result';
select pg_sleep(2);
commit;
SQL
session_a=$!

sleep 0.5

start=$(date +%s%N)
door_2="$(psql_q -c "set role service_role" \
  -c "select public.checkin_credential('race-qr-token', 'race-door-2') ->> 'result'" 2>&1 || true)"
waited_ms=$(( ($(date +%s%N) - start) / 1000000 ))
wait "$session_a"
door_1="$(grep -E '^[a-z_]+$' "$door_1_out" | head -1)"
rm -f "$door_1_out"

[ "$door_1" = "valid" ] || fail "a primeira leitura deveria liberar; saída: $door_1"
grep -qx "already_used" <<<"$door_2" \
  || fail "a segunda leitura simultânea deveria dar já usado; saída: $door_2"
[ "$waited_ms" -ge 1000 ] \
  || fail "a segunda leitura deveria esperar a primeira (esperou ${waited_ms}ms)"
echo "ok 5 - mesmo QR em duas portarias ao mesmo tempo: só uma libera (a outra esperou ${waited_ms}ms)"
