-- Calculadoras de evento (site de marketing, /calculadoras): o organizador
-- que chega pelo botão "Criar lista de confirmação" cria o evento com o
-- cálculo que fez. O app decodifica e saneia o estado (@rsvp/calc) antes de
-- gravar; o painel usa o snapshot para recalcular a lista de compras para
-- os confirmados.
--
--   calc_snapshot: { "v": 1, "t": "<tipo>", "i": { ...entradas } }
--   calc_origem:   "calc-<tipo>" — de qual calculadora o evento veio
--                  (mede a conversão calculadora → evento criado).
--
-- Compatível com o código já em produção: colunas novas, anuláveis, sem
-- default; quem não manda o cálculo não é afetado.

alter table public.events
  add column calc_snapshot jsonb,
  add column calc_origem text;

alter table public.events
  add constraint events_calc_snapshot_shape check (
    calc_snapshot is null
    or (jsonb_typeof(calc_snapshot) = 'object' and pg_column_size(calc_snapshot) <= 4096)
  ),
  add constraint events_calc_origem_format check (
    calc_origem is null or calc_origem ~ '^calc-[a-z-]{1,40}$'
  );

-- O organizador grava as duas colunas só ao criar o evento (RLS de insert
-- continua exigindo owner_id = auth.uid()). Depois disso são só leitura
-- para ele: não há grant de update.
grant insert (calc_snapshot, calc_origem) on public.events to authenticated;
