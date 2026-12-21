# apps/app — CLAUDE.md

Produto autenticado (`app.confirmapresenca.com.br`). Leia também o `CLAUDE.md` da raiz —
as regras de segurança de lá se aplicam integralmente aqui.

## O que existe nesta fase

- Auth Google via `@supabase/ssr`, sessão em cookie `httpOnly`
  (`src/middleware.ts` faz refresh de sessão e protege `/dashboard` e
  `/events/*`; redireciona para `/login` sem sessão).
- CRUD de evento (`/events/new`, `/events/:id`, `/events/:id/edit`),
  dashboard com contagem de confirmados/pendentes.
- RSVP público (`/e/:public_token`) e seus três Route Handlers
  (`/api/rsvp/:public_token`, `.../confirm`, `.../response/:guestToken`).
- Convites por lista (`events.invite_mode = 'list'`, spec em
  `docs/convites-por-lista.md`): convite pessoal `/c/:guestToken` e a
  resposta em `POST /api/rsvp/invite/:guestToken` (públicos, service role,
  posse pelo `guest_token` do **titular**); rotas do organizador em
  `/api/events/:id/invites/*` (client autenticado). A resposta, dos dois
  lados, passa por `respondToInvite` (`src/lib/invites.ts`) → RPC
  `respond_invite`, que grava titular + acompanhantes numa transação.
  Em modo lista, `.../confirm` e `.../response/:guestToken` respondem
  `INVITE_ONLY` — o convidado não cria nome nem troca o nome cadastrado.
- Página do convite (`/e` e `/c`) montada por `components/invite/InvitePage.tsx`:
  tema de cores (`events.theme`, lista em `lib/event-themes.ts`, igual ao
  `check` do banco — `db-integration.sh` compara), "adicionar à agenda"
  (Google + `.ics` em `/e/:public_token/agenda`, duração padrão de 4h),
  mapa/Waze e contagem regressiva. Restrição alimentar opcional
  (`events.ask_dietary`): um texto por grupo, gravado no titular
  (`guests.dietary_restrictions`, via `p_dietary` em `respond_invite`),
  no painel e no CSV. Essas colunas são lidas com `select("*")` e só
  gravadas quando o organizador mexe nelas, para o código funcionar antes
  de a migração chegar ao banco.
- `noindex, nofollow` global (`layout.tsx` + `robots.ts`) — este app **não
  deve ser indexado**. Se adicionar novas rotas públicas, não remova esse
  bloqueio. A única exceção no `robots.ts` é o robô do AdSense
  (`Mediapartners-Google`) em `/e/`, para anúncios relacionados ao conteúdo
  (ele não indexa), com `/e/*/credencial` bloqueado. Não libere páginas com
  dados pessoais (`/c/`, credencial, portaria).

## Dois clients Supabase — não os confunda

| Client | Onde | Autoridade | Uso |
|---|---|---|---|
| `getSupabaseServerClient()` (`src/lib/supabase/server.ts`) | Server Components, Server Actions, Route Handlers autenticados | Sujeito a RLS, vinculado à sessão do cookie | Tudo que é do organizador logado (`/dashboard`, `/events/*`, `/api/events/*`) |
| `createSupabaseServiceClient()` (`@rsvp/db`) | Só nos Route Handlers de `/api/rsvp/*` e `/api/validate/*` (portaria, autorizada pelo token do link — só chamam as funções `checkin_*`) e nas Server Components de `/e/:public_token`, `/c/:guestToken` e `/v/:linkToken` | **Bypassa RLS** | Fluxo anônimo de convidado, onde não existe `auth.uid()` |
| `createSupabaseBrowserClient()` (`src/lib/supabase/browser.ts`) | Client Components | Sujeito a RLS, publishable key | Login OAuth, upload de imagem no `EventForm` |

Regra prática: se você está escrevendo um handler novo e a rota começa com
`/api/rsvp/`, use o service client **e valide `public_token`/`guest_token`
manualmente** antes de tocar qualquer linha — não existe RLS te protegendo
ali. Se a rota é qualquer outra coisa sob `/api/events` ou páginas de
`/dashboard`/`/events`, use `getSupabaseServerClient()` e deixe o RLS
(`auth.uid() = owner_id`) fazer o trabalho de isolar dados entre
organizadores.

## Padrões de segurança específicos deste app

- **Nunca importe `@rsvp/db`'s `createSupabaseServiceClient` em um arquivo
  `"use client"`** — isso vazaria a tentativa de uso da service key para o
  bundle do browser (e falharia em runtime, mas não deve nem chegar a isso;
  se o build reclamar de `SUPABASE_SECRET_KEY` não configurada
  no client, é sinal de import no lugar errado).
- **Toda resposta de erro de Route Handler passa por `apiError()`**
  (`src/lib/api-response.ts`) — não retorne `NextResponse.json({ message })`
  solto, para manter o formato `{ error: { code, message } }` e os códigos
  (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`,
  `LIMIT_REACHED`, `PLAN_LIMIT`, `RATE_LIMITED`, `EVENT_CANCELLED`,
  `INVITE_ONLY`, `INVITE_CANCELLED`, `COMPANION_LIMIT`, `NOT_CONFIRMED`,
  `INTERNAL_ERROR`) consistentes com o que o frontend
  espera.
- **Credencial só para confirmado.** Não emita QR para quem não está com
  `response = 'yes'` (ou tem o convite cancelado): o banco recusa
  (`RS412`, trigger `credentials_enforce_confirmed`) e a página de
  credencial filtra o grupo antes de chamar `ensureCredential`.
- **`middleware.ts` é a única linha de proteção de rota por path.** Se
  adicionar uma nova área autenticada, inclua o prefixo em
  `PROTECTED_PATHS` — mas não dependa só disso: páginas Server Component
  sensíveis também devem chamar `requireUser()` (`src/lib/auth.ts`), porque
  o middleware pode ser bypassado por chamadas diretas a Route Handlers.
- **Upload de imagem de evento** (`EventForm.tsx`) sobe direto do browser
  para o Storage (`event-images`) usando a sessão do usuário — a policy do
  bucket restringe escrita a `event-images/<auth.uid()>/...`. Se mudar esse
  fluxo, não remova a checagem de pasta por `auth.uid()` na policy nem passe
  a aceitar um path arbitrário vindo do client.
- **`guest_token` é a única credencial guardada em `localStorage`**
  (`RsvpForm.tsx`). Ele só permite alterar a própria resposta de RSVP de
  quem o recebeu — não é um token de sessão e não deve virar um. Não crie
  novos usos desse padrão para dados sensíveis do organizador.
- **Lotação (`max_people`) é validada no servidor e no banco**, nunca
  confie em uma checagem só no client — o form pode ser contornado com uma
  chamada direta à API. O limite que vale é `getEffectiveMaxPeople`
  (`src/lib/addons.ts`): o menor entre `max_people` e o teto contratado
  (`getPeopleCap`). Criar/editar evento acima do teto responde `PLAN_LIMIT`
  (402). Qualquer novo fluxo que crie `guests` deve repetir a pré-checagem
  de `LIMIT_REACHED` e passar o erro do insert por `dbWriteError()`, que
  traduz o trigger `guests_enforce_capacity` (a garantia real) — e gravar
  um grupo num único insert, para ele entrar inteiro ou não entrar.
- **Datas do formulário (`datetime-local`) são convertidas para ISO/UTC**
  antes de enviar à API — ao mexer em `EventForm.tsx`, preserve essa
  conversão para não gravar horário errado no fuso do servidor.

## Ao adicionar uma fase futura (QR/anti-penetra, pagamento, anúncios)

As colunas já existem (`anti_penetra`, `credentials`, `access_links`,
`is_paid`) mas propositalmente sem lógica. Antes de implementar:
- QR/credencial: o `qr_token` de `credentials` deve ser tratado como
  segredo de curta duração — não o exponha em nenhuma resposta de API que
  não seja a tela de exibição do próprio convidado/validador.
- Validação na porta (`access_links`): esses tokens dão acesso a uma
  operação sensível (marcar check-in); trate como equivalente a uma sessão
  de operador — considere expiração (`expires_at`) obrigatória e não
  opcional.
