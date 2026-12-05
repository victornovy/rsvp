-- Endurecimento apontado pelo Security Advisor do Supabase.
--
-- 1) checkin_credential: a migração 20260724000002 fez `revoke ... from
--    public`, mas o Supabase concede EXECUTE em funções do schema public
--    diretamente a `anon` e `authenticated` (default privileges). Revogar de
--    `public` não remove esses grants explícitos, então a RPC continuava
--    chamável via /rest/v1/rpc/checkin_credential sem passar pela nossa rota.
--    Só a service_role (usada pela rota /api/validate/:linkToken/checkin)
--    deve executá-la.
revoke execute on function public.checkin_credential(text, text) from anon, authenticated;

-- 2) set_updated_at: fixa o search_path (lint 0011_function_search_path_mutable).
--    A função só usa now(), que vem de pg_catalog (sempre resolvido).
alter function public.set_updated_at() set search_path = '';
