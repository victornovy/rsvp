-- Uma credencial válida (ativa ou usada) por pessoa.
--
-- Sem isto, duas chamadas de ensureCredential ao mesmo tempo (ou uma leitura
-- desatualizada — o cache do Next.js fazia a página da credencial achar que
-- não havia QR e criar outro a cada visita) deixavam a mesma pessoa com
-- vários QRs ativos, e cada um liberava uma entrada na portaria.
--
-- Aplicada em produção antes do merge (pelo conector do Supabase, que
-- gravou esta versão no histórico). Idempotente por garantia.
--
-- Antes do índice, revoga as duplicatas que já existirem: fica a usada (se
-- houver) ou a mais recente.

with ranked as (
  select id,
         row_number() over (
           partition by guest_id
           order by (status = 'used') desc, created_at desc, id desc
         ) as rn
    from public.credentials
   where status <> 'revoked'
)
update public.credentials c
   set status = 'revoked'
  from ranked r
 where c.id = r.id
   and r.rn > 1
   and c.status = 'active';

create unique index if not exists credentials_one_valid_per_guest
  on public.credentials (guest_id)
  where status <> 'revoked';
