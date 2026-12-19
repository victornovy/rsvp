-- Credencial usada é definitiva.
--
-- O painel deixava "revogar" e "reemitir" uma credencial que já tinha
-- passado pela portaria. A usada virava `revoked`, o índice
-- credentials_one_valid_per_guest liberava uma nova `active` (a reemissão, ou
-- a própria página da credencial via ensureCredential) e a mesma pessoa — ou
-- quem recebesse o link dela — entrava de novo. De quebra o registro da
-- entrada sumia das estatísticas da portaria.
--
-- Nenhum fluxo legítimo tira uma credencial de `used`: a revogação por
-- desconfirmação (guests_after_change, respond_invite) só mexe em `active`.
-- Esta trava vale para qualquer papel, inclusive a service role.

create or replace function public.enforce_credential_used_final()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'used' and new.status is distinct from 'used' then
    raise exception using errcode = 'RS423', message = 'credential already used';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_credential_used_final() from public, anon, authenticated;

-- Idempotente: pode ter sido aplicada à mão no SQL Editor antes do merge.
drop trigger if exists credentials_used_final on public.credentials;
create trigger credentials_used_final
  before update of status on public.credentials
  for each row execute function public.enforce_credential_used_final();
