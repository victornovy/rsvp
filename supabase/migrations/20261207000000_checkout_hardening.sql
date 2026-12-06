-- Endurecimento do checkout (Mercado Pago).
--
-- Antes, a cobrança era identificada no Mercado Pago por
-- `external_reference = "<event_id>:<addon>"` e o webhook confiava no
-- `metadata.people_limit` e no status, sem conferir valor nem moeda. A linha
-- `pending` criada no checkout nunca era ligada ao pagamento real (o webhook
-- inseria outra), e estorno/contestação não desativavam o add-on.
--
-- Agora:
-- - Cada checkout cria uma linha em `payments` (a "intenção"), escrita só
--   pelo servidor, com evento, add-on, pacote (`people_limit`) e valor do
--   catálogo. O `external_reference` enviado ao Mercado Pago é o id dessa
--   linha — o webhook lê evento/add-on/pacote/valor daqui, nunca do payload.
-- - `checkout_id` agrupa as tentativas de pagamento de um mesmo checkout
--   (o Checkout Pro aceita uma nova tentativa depois de um cartão recusado,
--   e cada tentativa tem seu próprio id no Mercado Pago). Na intenção,
--   `checkout_id = id`.
-- - `event_addons.payment_id` liga o add-on ao pagamento que o ativou:
--   ativar de novo (webhook repetido) não duplica, e estorno desativa
--   exatamente o add-on daquele pagamento.

alter table public.payments
  add column people_limit integer,
  add column checkout_id uuid references public.payments(id) on delete cascade;

create index idx_payments_checkout on public.payments(checkout_id);

alter table public.event_addons
  add column payment_id uuid references public.payments(id) on delete set null,
  add constraint event_addons_payment_id_key unique (payment_id);

-- RLS de payments/event_addons não muda: o dono só lê, escrita é exclusiva
-- da service_role (checkout e webhook).
