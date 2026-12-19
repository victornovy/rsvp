# RSVP — CLAUDE.md (raiz do monorepo)

SaaS de confirmação de presença para eventos — marca **Confirma Presença**
(`confirmapresenca.com.br`). Texto exibido usa `@rsvp/brand`, nunca o nome
escrito à mão; os identificadores internos (`@rsvp/*`, `/api/rsvp/*`,
tabelas) continuam `rsvp` de propósito. O MVP (Fases 1–5) está
entregue — ver `README.md` para o detalhe de cada fase e o setup:

1. **Fundação + RSVP básico** — login Google, CRUD de eventos, link público
   `/e/:public_token`, acompanhantes, lotação validada no servidor.
2. **Anti-penetra** — credencial com QR por pessoa confirmada, links de
   portaria `/v/:linkToken`, check-in atômico (`checkin_credential`).
3. **Painel do organizador** — busca/filtros, export CSV, múltiplos links de
   validador com rótulo, toasts.
4. **Monetização** — plano free (30 pessoas, anti-penetra grátis, com
   anúncios) + add-ons por evento via Mercado Pago (`scale`, `remove_ads`,
   `whatsapp`), ativados só pelo webhook. Funil de venda em
   `funnel_events` (README, Monetização item 7).
5. **Aquisição** — site de marketing indexável (landing, preços, blog em
   markdown, SEO técnico, analytics sem cookies) e convite por WhatsApp via
   `wa.me`.

Próximas frentes (validação offline, WhatsApp Business API, B2B/white-label
etc.) estão em [`docs/BACKLOG.md`](docs/BACKLOG.md) e **não devem ser
implementadas a menos que explicitamente pedido**. Também fora de escopo por
ora: domínio próprio (`custom_domain` saiu de venda; existe só no tipo e no
banco para compras antigas) e envio automático em massa por WhatsApp.
Testes automatizados existem para o banco (`supabase/tests/`) e para as
calculadoras (`packages/calc`, `pnpm --filter @rsvp/calc test`), ambos no
CI; app e marketing ainda não têm.

## Arquitetura

```
/apps/app         → app.confirmapresenca.com.br  (produto, autenticado, noindex)
/apps/marketing   → confirmapresenca.com.br       (landing, preços, blog — indexável)
/packages/db      → client Supabase (browser/server/service) + tipos gerados
/packages/pricing → catálogo de preços dos add-ons (fonte única p/ app e marketing)
/packages/calc    → calculadoras de evento (funções puras, testes com vitest) p/ marketing e painel
/packages/brand   → marca "Confirma Presença": nome, domínio, contato, ícone (fonte única)
/supabase/migrations → schema SQL, RLS, triggers, storage bucket
```

Cada diretório relevante tem seu próprio `CLAUDE.md` com regras específicas:
[`apps/app/CLAUDE.md`](apps/app/CLAUDE.md), [`apps/marketing/CLAUDE.md`](apps/marketing/CLAUDE.md),
[`packages/db/CLAUDE.md`](packages/db/CLAUDE.md). Leia o do diretório em que
você está trabalhando além deste.

Stack: Next.js 14 (App Router) + TypeScript estrito + Tailwind + Supabase
(Postgres + Auth + Storage). Gerenciador: **pnpm** (workspaces). Deploy:
Netlify — não usar APIs exclusivas da Vercel.

## Comandos

```bash
pnpm install
pnpm dev:app              # apps/app em :3000
pnpm dev:marketing         # apps/marketing em :3001
pnpm typecheck            # todos os pacotes
pnpm --filter @rsvp/app typecheck
pnpm build:app             # ou build:marketing
pnpm db:types              # regenera packages/db/src/types.generated.ts
pnpm db:test               # testes de banco (precisa de `supabase db start`)
pnpm --filter @rsvp/calc test  # testes das calculadoras
```

Migrações vivem em `/supabase/migrations/*.sql` e são aplicadas com
`supabase db reset` (local) e, em produção, pelo workflow
`.github/workflows/supabase-deploy.yml` a cada merge na `main` (manual:
`supabase db push --remote` — na CLI v3, sem `--remote` o alvo é o banco
local). Migrações precisam ser compatíveis com o código já em produção
(front e banco são publicados em paralelo). Nunca edite uma
migração já aplicada em produção — crie uma nova.

## Convenções gerais

- TypeScript estrito em todo lugar; não introduza `any` para calar o
  compilador — resolva a causa raiz (ver nota sobre versões abaixo).
- Erros de API sempre no formato `{ error: { code, message } }` (ver
  `apps/app/src/lib/api-response.ts`). Não vaze stack traces, mensagens de
  driver Postgres ou detalhes internos nas respostas — logue no servidor,
  responda com mensagem genérica.
- Validação de entrada com `zod` em toda rota que recebe body (`apps/app/src/lib/validation.ts`).
  Nenhum Route Handler deve confiar em `request.json()` sem parsear.
- Datas e horas exibidas ou exportadas passam por `formatInEventTimeZone`
  (`apps/app/src/lib/dates.ts`, fuso de Brasília). `Intl` sem `timeZone`
  formata em UTC no servidor (Netlify) e adianta o horário em 3h.
- Não adicione dependências novas sem necessidade clara; ao adicionar,
  confirme que a versão é compatível com o restante do stack (ver
  "Armadilha de versão" abaixo).

## Armadilha de versão conhecida (não repita)

`@supabase/ssr` e `@supabase/supabase-js` têm acoplamento de tipos forte.
Uma vez, um pin desatualizado de `@supabase/ssr` (`^0.5.2`) contra um
`@supabase/supabase-js` recente (`2.110.x`) fez **todo** `.from(...).select()`
inferir `never` silenciosamente (sem erro óbvio na primeira leitura) —
`supabase.from("events").select("*")` retornava dados tipados como `never[]`.
Regra: sempre que atualizar um dos dois pacotes, atualize o outro junto e
confira `npm view @supabase/ssr@<versão> peerDependencies` para saber qual
faixa de `supabase-js` ele espera. Rode `pnpm --filter @rsvp/app typecheck`
depois de qualquer bump.

## Regras e padrões de segurança (aplicam-se a todo o monorepo)

1. **Nunca exponha `SUPABASE_SECRET_KEY` (secret key `sb_secret_...`, papel
   `service_role`) ao client.** Ela só pode ser
   lida em código que roda exclusivamente no servidor (Route Handlers,
   Server Components, `packages/db/src/service.ts`). Nunca a importe em um
   arquivo com `"use client"`, nunca a passe como prop para um Client
   Component, nunca a logue.
2. **RLS é a linha de defesa padrão.** Toda tabela nova precisa de
   `alter table ... enable row level security` e políticas explícitas antes
   de ir para produção. Não crie tabelas "temporariamente sem RLS".
3. **O fluxo público (RSVP anônimo) é a exceção deliberada, não o padrão.**
   Ele usa o service-role client porque não há `auth.uid()` para o RLS
   validar. Isso significa que a validação de posse (o registro pertence ao
   `public_token`/`guest_token` informado) precisa ser feita **explicitamente
   em código de aplicação**, sempre no servidor. Nunca adicione um novo
   endpoint que use o service-role client sem essa checagem. O mesmo vale
   para a credencial (`guest_token` → `credentials`) e para a portaria
   (`/api/validate/:linkToken/*`, autorizada só pelo `access_links.token`
   ativo e não expirado/revogado).
4. **Nunca confie em IDs vindos do client para decidir propriedade.** Em
   rotas autenticadas, a posse é garantida pelo RLS (`auth.uid() = owner_id`)
   — não adicione um `.eq("owner_id", bodyOwnerId)` vindo do request. Em
   rotas públicas, a posse é o token (`public_token`/`guest_token`), nunca um
   ID numérico/uuid adivinhável sozinho (`public_token`, `guest_token`,
   `qr_token` ou token de `access_links`).
5. **Nunca escreva SQL concatenando strings.** Use sempre o query builder do
   Supabase (`.eq()`, `.ilike()`, etc.) ou, se uma migração precisar de SQL
   dinâmico, use identificadores validados por allowlist — nunca interpole
   input de usuário.
6. **Segredos ficam em `.env.local` (nunca commitado).** `.env.example` só
   tem placeholders. Antes de commitar, rode `git status` e confira que
   nenhum arquivo com credencial real foi staged.
7. **Uploads (Supabase Storage) precisam de validação de tipo/tamanho** antes
   de subir — hoje isso vive no client (`EventForm.tsx`) e nas policies de
   Storage (que restringem escrita à pasta do próprio `owner_id`). Se mover
   o upload para o servidor, mantenha as duas camadas.
8. **Sessão só em cookies `httpOnly`** (via `@supabase/ssr`). Não guarde o
   token de sessão do organizador em `localStorage`/`sessionStorage`. O
   `guest_token` do RSVP público é a única exceção deliberada — ele não dá
   acesso a nada além da própria confirmação de presença de quem o recebeu,
   então guardá-lo em `localStorage` no navegador do convidado é aceitável.
9. **Least privilege por rota.** Um Route Handler que só precisa do client
   autenticado (`getSupabaseServerClient`) não deve importar o service-role
   client "por garantia". Se um handler mistura os dois, documente por quê.
10. **Rate limiting / anti-abuso dos endpoints públicos (`/api/rsvp/*`)
    ainda não existe** — é uma lacuna conhecida desta fase, não confunda com
    "resolvido". Antes de abrir esses endpoints para tráfego real em
    produção, considere adicionar throttling (ex.: por IP/token) e captcha
    se houver abuso.
11. **Limite do plano e lotação são garantidos no banco** (migração
    `20261206000000_enforce_people_limit.sql`, testada em
    `supabase/tests/`). Em `events`, `anon` não escreve e `authenticated`
    só tem `INSERT`/`UPDATE` **por coluna** — `is_paid`, `id`, timestamps
    e, depois de criado, `owner_id`/`public_token` são só da service role.
    Coluna nova que o organizador deve editar precisa entrar no grant (numa
    migração nova). `calc_snapshot`/`calc_origem` (calculadoras) só têm
    grant de `INSERT`: gravados na criação, a partir do estado decodificado
    e saneado por `@rsvp/calc` no servidor — nunca de texto livre do client. O trigger `events_enforce_plan_limits` impede
    `anon`/`authenticated` de subir `max_people` acima do teto contratado
    (`FREE_PEOPLE_LIMIT` = 30 em `packages/pricing`, ou o maior
    `people_limit` de um `scale` ativo). O trigger `guests_enforce_capacity`
    trava a linha do evento (`for update`) e recusa qualquer confirmação
    além da lotação efetiva (menor entre `max_people` e o teto), inclusive
    vinda da service role — isso fecha a corrida do "ler contagem, depois
    inserir". As checagens nas rotas continuam como pré-validação com
    mensagem clara; erros do banco (`RS402`/`RS409`/`42501`) são traduzidos
    por `dbWriteError()` em `apps/app/src/lib/api-response.ts`. Nunca leia
    `events.max_people` sozinho como limite — use `getEffectiveMaxPeople`.
    O 30 está duplicado no SQL (última definição em
    `20261219041500_free_limit_30.sql`); `supabase/tests/db-integration.sh` falha no
    CI se os dois divergirem. Mudou essas regras? Atualize os testes.
    **Convites por lista** (migração `20261209000000_invite_list.sql`, spec
    em [`docs/convites-por-lista.md`](docs/convites-por-lista.md)): o trigger
    `guests_enforce_invite` impede o fluxo público de criar titular em evento
    `invite_mode = 'list'` (`RS403`), aplica a cota de acompanhantes
    (`RS422`, trava o titular), bloqueia confirmação em convite cancelado
    (`RS410`) e preenche `responded_by`; `guests_after_change` revoga o QR
    ativo de quem deixa de estar confirmado; `credentials_enforce_confirmed`
    recusa criar/reativar QR para quem não está confirmado (`RS412`). Credencial `used` é definitiva
    (`credentials_used_final`, `RS423`): nem revogar nem reemitir, senão a
    pessoa ganha QR novo e entra de novo. A
    resposta de convite (titular + acompanhantes) é uma transação só, via
    RPC `respond_invite` (invoker: RLS vale para o organizador). Entrada
    manual na portaria só via `checkin_manual`/`checkin_search` (service
    role, opção `allow_manual_checkin`).
12. **Pagamento: nunca confie no payload do webhook.** Add-ons só são
    ativados em `POST /api/webhooks/mercadopago`, que exige `x-signature`
    válida (sem `MERCADOPAGO_WEBHOOK_SECRET` responde 503), **sempre**
    rebusca o pagamento na API do Mercado Pago e passa só essa resposta a
    `applyPaymentNotification` (`apps/app/src/lib/payment-notifications.ts`).
    Evento, add-on, pacote e valor vêm da **intenção** gravada pelo
    checkout em `payments` (`external_reference` = id dela); só libera se
    valor e moeda pagos baterem. Idempotência via
    `payments.provider_payment_id` e `event_addons.payment_id` (ambos
    únicos); estorno/contestação desativa o add-on do pagamento. O client
    nunca manda preço — só add-on/pacote — e só é redirecionado para
    `init_point` em domínio do Mercado Pago (`lib/checkout-url.ts`). A volta
    do pagamento ignora o `status` da URL e consulta
    `/api/events/:id/checkout-status`. `event_addons`/`payments` só têm
    policy de `select` para o dono — escrita é exclusiva da service role
    (testado em `supabase/tests/database/checkout.test.sql`).
    `MERCADOPAGO_ACCESS_TOKEN` segue a mesma regra da service-role key: só
    servidor.
13. **Funções `security definer`** (ex.: `checkin_credential`) precisam de
    `EXECUTE` revogado e concedido só à `service_role`, para não serem
    chamáveis direto pela API REST do Supabase. **Revogar só de `public`
    não basta:** o Supabase concede `EXECUTE` explicitamente a `anon` e
    `authenticated` — use `revoke execute ... from public, anon,
    authenticated`. Toda função nova também precisa de `set search_path = ''`.
    Depois de aplicar, confira o Security Advisor (`get_advisors`).
14. **O anti-penetra é grátis por princípio de produto.** Não coloque QR /
    validação atrás de add-on pago; preços vivem só em `packages/pricing`.
15. **Anúncios só onde não atrapalham.** `<AdSlot />` vive na página do
    convidado, no `/dashboard`, no fim da página do evento e no blog e nas
    calculadoras do marketing (até 3 por página, nunca entre o resultado e
    o convite para criar a lista) — nunca em formulários, login, pagamento, credencial,
    portaria ou nas páginas de conversão do marketing. No painel, somem se
    o organizador tem evento vigente com `remove_ads` (ou com um `scale`, que
    inclui `remove_ads` e `whatsapp` — use `addonsGranting`) (`organizerIsAdFree`,
    client autenticado/RLS — nunca service role).
16. **Ofertas de add-on não podem virar incômodo.** Nunca abrem sozinhas
    (só depois de uma ação do organizador ou como conteúdo da própria
    seção), uma por vez, nunca em páginas de convidado/portaria nem em
    evento cancelado; "Agora não" grava `dismissed` em `funnel_events` e a
    oferta não volta para aquele evento. Toda oferta nova registra o funil
    (`shown`/`clicked`/`dismissed` via `trackFunnel`, `checkout_started`
    no servidor) — novo `placement` entra no `check` da tabela (migração
    nova) e em `FUNNEL_PLACEMENTS`; `db-integration.sh` falha se divergirem.
