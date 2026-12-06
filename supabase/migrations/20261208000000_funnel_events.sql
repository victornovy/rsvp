-- Funil de venda dos add-ons.
--
-- Cada oferta mostrada ao organizador grava etapas aqui:
--   shown            → a oferta apareceu
--   clicked          → abriu a revisão da compra
--   dismissed        → "Agora não" (a oferta não volta a abrir sozinha
--                      naquele evento, em nenhum aparelho)
--   checkout_started → o servidor criou o checkout (rota /api/checkout)
-- O "pagou" não é gravado aqui: sai de `payments`/`event_addons`, que só o
-- webhook escreve — não dá para forjar conversão.
--
-- `event_id` é opcional porque a oferta de vagas aparece também no
-- formulário de criação, quando o evento ainda não existe.
--
-- Escrita: o próprio organizador (authenticated), só em nome dele e só em
-- eventos dele; colunas por grant, `owner_id` vem do JWT. Sem update/delete.

create table public.funnel_events (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id   uuid references public.events(id) on delete cascade,
  addon      text not null check (addon in ('scale', 'remove_ads', 'whatsapp')),
  step       text not null check (step in ('shown', 'clicked', 'dismissed', 'checkout_started')),
  placement  text not null check (placement in
               ('copy_link', 'whatsapp_section', 'plan_panel', 'event_form', 'capacity_card')),
  created_at timestamptz not null default now()
);

create index idx_funnel_events_event_step on public.funnel_events(event_id, step);
create index idx_funnel_events_owner_created on public.funnel_events(owner_id, created_at);
create index idx_funnel_events_addon_step on public.funnel_events(addon, step, created_at);

alter table public.funnel_events enable row level security;

create policy "owner reads funnel events"
  on public.funnel_events for select
  to authenticated
  using (owner_id = (select auth.uid()));

create policy "owner records funnel events"
  on public.funnel_events for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and (
      event_id is null
      or exists (
        select 1 from public.events e
         where e.id = event_id and e.owner_id = (select auth.uid())
      )
    )
  );

revoke all on public.funnel_events from anon, authenticated;
grant select on public.funnel_events to authenticated;
grant insert (event_id, addon, step, placement) on public.funnel_events to authenticated;

-- Anti-abuso: a tabela é gravável pela API REST, então limita o volume por
-- organizador (uso normal fica bem abaixo disso).
create or replace function public.enforce_funnel_events_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and (
    select count(*) from public.funnel_events
     where owner_id = new.owner_id
       and created_at > now() - interval '1 minute'
  ) >= 60 then
    raise exception 'funnel events rate limit'
      using errcode = 'RS429';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_funnel_events_rate() from public, anon, authenticated;

create trigger funnel_events_enforce_rate
  before insert on public.funnel_events
  for each row execute function public.enforce_funnel_events_rate();
