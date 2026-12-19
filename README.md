# Confirma Presença

Marca e domínio: **Confirma Presença** em `confirmapresenca.com.br` (o
repositório e os pacotes internos continuam `rsvp` / `@rsvp/*`).

SaaS de confirmação de presença para eventos. Fases entregues:

- **Fase 1 — fundação + RSVP básico:** organizador loga com Google, cria
  evento, recebe um link público, e convidados confirmam presença.
- **Fase 2 — controle de acesso anti-penetra:** quando o organizador ativa
  `anti_penetra` num evento, cada pessoa confirmada recebe uma credencial com
  QR único, e a portaria valida entradas em tempo real por um link temporário
  (ver [Fluxo anti-penetra](#fluxo-anti-penetra-fase-2) abaixo).
- **Fase 3 — painel do organizador:** busca/filtros na lista de convidados,
  exportação em CSV, aviso ao reduzir a lotação abaixo do já confirmado,
  múltiplos links de validador simultâneos (um por portão, por exemplo) e
  toasts de feedback nas ações (ver
  [Painel do organizador](#painel-do-organizador-fase-3) abaixo).
- **Fase 4 — monetização:** plano free (até 30 pessoas, anti-penetra
  incluso, com anúncios) e add-ons pagos por evento via Mercado Pago
  (mais convidados, remover anúncios, convite por WhatsApp) — ver
  [Monetização](#monetização-fase-4) abaixo.
- **Fase 5 — aquisição:** site de marketing completo e indexável (landing,
  preços, blog, SEO técnico, analytics sem cookies) e o add-on de convite
  por WhatsApp — ver [Site de marketing](#site-de-marketing-fase-5) e
  [Add-on WhatsApp](#add-on-whatsapp-fase-5) abaixo.

Envio automático em massa por WhatsApp (via WhatsApp Business API) fica
para uma fase futura — nesta fase é `wa.me` (o organizador/convidado ainda
dispara a mensagem manualmente, só que já pronta).

## Arquitetura

```
/apps/app         → app.confirmapresenca.com.br  (produto, noindex)
/apps/marketing   → confirmapresenca.com.br       (landing, blog e páginas institucionais — indexável)
/packages/db      → client Supabase (browser/server/service) + tipos gerados
/packages/pricing → catálogo de preços dos add-ons, compartilhado entre app e marketing
/packages/calc    → lógica das calculadoras de evento (funções puras + testes), usada pelo marketing e pelo painel
/packages/brand   → nome, tagline, domínio, e-mail de contato e geometria do ícone
/docs/brand       → logo (SVG com texto em contorno), ícone e PNG 180px
/supabase/migrations → schema SQL, RLS, triggers, storage bucket
```

Gerenciador de pacotes: **pnpm** (workspaces). Stack: Next.js 14 (App Router)
+ TypeScript + Tailwind + Supabase (Postgres + Auth + Storage), hospedado na
Netlify.

## 1. Criar o projeto Supabase

1. Crie um projeto em https://supabase.com/dashboard.
2. Em **Project Settings > API Keys**, anote a **publishable key**
   (`sb_publishable_...`) e crie/anote uma **secret key** (`sb_secret_...`);
   a `Project URL` fica em **Project Settings > Data API**. O projeto usa o
   padrão novo de chaves do Supabase — as chaves legadas (`anon` /
   `service_role`) também funcionam como valor nas mesmas variáveis, mas o
   Supabase recomenda migrar.
3. Instale a CLI do Supabase **v3** (`brew install supabase/tap/supabase`,
   `npx supabase@latest` ou veja a
   [documentação oficial](https://supabase.com/docs/guides/cli)). O CI usa a
   3.5.0. Atenção: na v3, comandos de banco (`db push`, `gen types`) miram o
   banco **local** por padrão — para o projeto remoto é preciso `--remote`.
4. Faça login e linke o projeto:
   ```bash
   supabase login
   supabase link --project-ref <seu-project-ref>
   ```

## 2. Rodar a migração

```bash
supabase db push --remote
```

Depois do primeiro deploy, isso passa a ser feito pelo CI a cada merge na
`main` (ver [CI/CD](#cicd)) — o comando manual fica para o setup inicial ou
emergências.

Isso aplica `/supabase/migrations/*.sql`, criando as tabelas `events`,
`guests`, `credentials`, `access_links`, `event_addons`, `payments`, as
policies de RLS, o trigger de `updated_at`, o bucket de Storage
`event-images` (público, com policies de escrita restritas ao dono) e a
função `checkin_credential` — a RPC atômica que faz o check-in na porta
(`security definer`, `EXECUTE` restrito à `service_role`; ver
[Fluxo anti-penetra](#fluxo-anti-penetra-fase-2)). `event_addons` e
`payments` só têm policy de `select` para o dono — escrita é exclusiva da
`service_role`, sempre a partir do webhook do Mercado Pago já validado no
servidor (ver [Monetização](#monetização-fase-4)). A migração mais recente
adiciona o add-on `whatsapp` e a coluna `events.whatsapp_message_template`
(ver [Add-on WhatsApp](#add-on-whatsapp-fase-5)).

Para desenvolver localmente com Postgres em Docker em vez do projeto remoto:

```bash
cp supabase/.env.example supabase/.env   # client ID/secret do Google (opcional)
supabase start      # sobe o stack local (Postgres, Auth, Storage, Studio)
supabase db reset   # reaplica as migrations do zero no banco local
```

A configuração do stack local fica em `supabase/config.jsonc` (formato da
CLI v3): portas, `site_url`/redirect de `http://localhost:3000/auth/callback`
e o provider Google, cujas credenciais vêm de `supabase/.env` (ignorado pelo
git). Esse arquivo vale **só para o ambiente local** — as configurações de
Auth do projeto de produção continuam no dashboard (passo 3).

### Gerar os tipos TypeScript

Um `packages/db/src/types.generated.ts` já vem no repositório (escrito à mão,
espelhando o schema). Depois de alterar as migrations, regenere com:

```bash
pnpm db:types
```

O script usa `supabase gen types typescript --remote`, que gera os tipos a
partir do projeto remoto já conectado via `supabase link` (não precisa de
`supabase start`/Docker). Para gerar a partir do Postgres local, rode
`supabase gen types typescript --schema public > packages/db/src/types.generated.ts`
(sem `--remote`, a CLI v3 usa o banco local).

## 3. Configurar login com Google

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um
   OAuth Client ID (tipo "Web application").
2. Em **Authorized redirect URIs**, adicione:
   `https://<seu-project-ref>.supabase.co/auth/v1/callback`
3. No Supabase Dashboard, vá em **Authentication > Providers > Google**,
   habilite e cole o Client ID / Client Secret.
4. Em **Authentication > URL Configuration**, adicione
   `http://localhost:3000/auth/callback` (dev) e a URL de produção do app
   (`https://app.confirmapresenca.com.br/auth/callback`) às Redirect URLs.

## 4. Variáveis de ambiente

Copie `.env.example` para `.env.local` dentro de **cada app**:

```bash
cp apps/app/.env.example apps/app/.env.local
cp apps/marketing/.env.example apps/marketing/.env.local
```

| Variável | Descrição |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) — pública, usada no client e no servidor, respeita RLS |
| `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_...`, papel `service_role`) — **usada só em Route Handlers**, nunca no client (necessária para o fluxo público de RSVP, que não passa por RLS). Na Netlify, marque como secret |
| `NEXT_PUBLIC_APP_URL` | URL do app do produto (ex: `http://localhost:3000`) |
| `NEXT_PUBLIC_MARKETING_URL` | URL da landing (ex: `http://localhost:3001`) |
| `MERCADOPAGO_ACCESS_TOKEN` | Token de acesso do Mercado Pago — **usado só no servidor** (cria preferências de checkout e consulta pagamentos) |
| `MERCADOPAGO_WEBHOOK_SECRET` | Assinatura secreta do webhook — **obrigatória**: sem ela o webhook recusa todas as notificações (503) e nenhum add-on é liberado |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | ID de cliente do AdSense (`ca-pub-...`), nos **dois** apps — deixe em branco para não exibir anúncios (ex: em dev). No marketing, também gera o `/ads.txt` |
| `NEXT_PUBLIC_ADSENSE_SLOT` | Id de um bloco de anúncio "display" do AdSense, nos dois apps (recomendado; sem ele o bloco vai sem `data-ad-slot`) |
| `NEXT_PUBLIC_ANALYTICS_ID` | Domínio configurado no Plausible (ex: `confirmapresenca.com.br`) — só usado em `apps/marketing`; em branco, nenhum script de analytics carrega |

## 5. Rodar localmente

```bash
corepack enable        # garante o pnpm certo via packageManager
pnpm install
pnpm dev:app            # http://localhost:3000
pnpm dev:marketing       # http://localhost:3001 (stub)
```

## 6. Deploy na Netlify

Cada app é publicado como um site Netlify separado, apontando para o mesmo
repositório. A configuração de build fica versionada em
`apps/app/netlify.toml` e `apps/marketing/netlify.toml` (comando de build,
`publish`, Node 22 — exigido pelo pnpm 11 — e um `ignore` que pula o build
quando nada daquele app, de `packages/` ou do lockfile mudou). No painel da
Netlify só falta:

1. Em **Build settings**, deixe **Base directory** vazio (raiz do
   repositório) e defina **Package directory** como `apps/app` (ou
   `apps/marketing` no segundo site) — é isso que faz a Netlify encontrar o
   `netlify.toml` certo. Os caminhos dentro dele (`publish`, `ignore`) são
   relativos à raiz, por isso o publish é `apps/app/.next`. Deixe build
   command e publish directory em branco no painel (o arquivo prevalece).
2. O runtime de Next.js (`@netlify/plugin-nextjs`) é detectado
   automaticamente — não usa nenhuma API exclusiva da Vercel.
3. Configure as variáveis de ambiente do passo 4 em cada site (segredos
   nunca vão no `netlify.toml`).
4. Atualize as Redirect URLs no Supabase Auth com o domínio final de
   produção do app.

### Domínio `confirmapresenca.com.br`

O código não tem domínio fixo: links de convite, portaria, OAuth, checkout
e SEO saem de `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_MARKETING_URL`. Trocar
ou configurar o domínio é só painel:

1. **DNS (Registro.br):** raiz e `www` → site `apps/marketing` na Netlify;
   `app` (CNAME) → site `apps/app`. Adicione os domínios em cada site da
   Netlify (HTTPS automático) e deixe `www` redirecionando para a raiz.
2. **Netlify, nos dois sites:** `NEXT_PUBLIC_APP_URL=https://app.confirmapresenca.com.br`,
   `NEXT_PUBLIC_MARKETING_URL=https://confirmapresenca.com.br` e, no
   marketing, `NEXT_PUBLIC_ANALYTICS_ID=confirmapresenca.com.br`. Faça um
   novo deploy — `NEXT_PUBLIC_*` entra no build.
3. **Supabase Auth → URL Configuration:** Site URL
   `https://app.confirmapresenca.com.br` e
   `https://app.confirmapresenca.com.br/auth/callback` nas Redirect URLs.
4. **Google Cloud → tela de consentimento OAuth:** `confirmapresenca.com.br`
   em domínios autorizados, nome "Confirma Presença", logo
   (`docs/brand/icon-180.png`) e links de privacidade/termos. A tela de
   login mostra o domínio `*.supabase.co` a menos que se contrate domínio
   personalizado no Supabase (opcional, pago).
5. **Mercado Pago:** `notification_url` e `back_urls` já vêm de
   `NEXT_PUBLIC_APP_URL` a cada checkout; se houver webhook fixo no painel,
   aponte para `https://app.confirmapresenca.com.br/api/webhooks/mercadopago`.
6. **AdSense e Plausible:** cadastre/verifique o novo domínio.
7. **E-mail:** `contato@confirmapresenca.com.br` (em `packages/brand`) precisa
   de MX num provedor de e-mail.
8. **Links já enviados:** se havia convites/QRs com o domínio antigo
   (`*.netlify.app`), mantenha um redirect 301 para o novo.

O `apps/app/netlify.toml` também envia `X-Robots-Tag: noindex, nofollow` em
todas as respostas, reforçando o noindex do produto.

## CI/CD

| O quê | Onde | Quando |
|---|---|---|
| Typecheck + testes de `packages/calc` + build dos dois apps | `.github/workflows/ci.yml` (job `app`) | todo PR e push na `main` |
| Migrações aplicam num Postgres limpo | `.github/workflows/ci.yml` (job `migrations`, `supabase db start` em Docker) | todo PR e push na `main` |
| Migrações pendentes em produção (dry-run) | `.github/workflows/supabase-dry-run.yml` (environment `production`) | PRs do próprio repo que alterem `supabase/migrations/**` |
| Deploy do banco (`supabase db push --remote`) | `.github/workflows/supabase-deploy.yml` | push na `main` que altere `supabase/migrations/**`, ou manual (aba Actions) |
| Deploy do front | Netlify (`apps/*/netlify.toml`) | push na branch configurada no site Netlify |

**Secrets do GitHub** — cadastre como *environment secrets* do environment
`Secret` (Settings → Environments → Secret), não como repository
secrets: assim só os jobs que declaram `environment: Secret` (deploy e
dry-run) recebem a senha do banco:

| Secret | Onde conseguir |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | https://supabase.com/dashboard/account/tokens |
| `SUPABASE_DB_PASSWORD` | senha do Postgres definida ao criar o projeto (Project Settings → Database) |
| `SUPABASE_PROJECT_REF` | o `xxxx` de `https://xxxx.supabase.co` |

Deploy e dry-run usam o environment `Secret` do GitHub — em Settings →
Environments → Secret dá pra exigir aprovação manual (vale para os
dois). Se restringir "Deployment branches" a `main`, o dry-run dos PRs fica
bloqueado — deixe "No restriction" ou inclua as branches de PR.

**Ordem de deploy.** Front (Netlify) e banco (GitHub Actions) são publicados
em paralelo. Escreva migrações compatíveis com o código anterior: adicione
colunas/tabelas antes de usá-las e nunca renomeie ou remova algo que o
código em produção ainda lê — faça em dois deploys.

## 7. Configurar Mercado Pago e AdSense

1. Use uma conta de **vendedor** do Mercado Pago (o login do Mercado Livre
   serve; para emitir nota, prefira conta PJ/MEI). Cadastre uma **chave
   Pix** na conta, senão o Pix não aparece no checkout.
2. Em https://www.mercadopago.com.br/developers/panel/app → **Criar
   aplicação** → *Pagamentos online* → **Checkout Pro**.
3. Comece pelas **credenciais de teste**: Access Token de teste em
   `MERCADOPAGO_ACCESS_TOKEN`, e em *Contas de teste* crie um comprador e um
   vendedor de teste (pague com os cartões de teste da documentação).
4. Na aplicação → **Webhooks** → *Configurar notificações*: URL
   `https://<seu app>/api/webhooks/mercadopago`, evento **Pagamentos**.
   Copie a **assinatura secreta** para `MERCADOPAGO_WEBHOOK_SECRET`
   (obrigatória) e use *Simular* para conferir que chega 200. O app também
   manda essa URL em cada checkout (`notification_url`, com
   `source_news=webhooks` para receber só o formato assinado). Localhost
   não recebe webhook: para testar o fluxo completo local, exponha a porta
   com um túnel (`ngrok http 3000` ou similar) e aponte
   `NEXT_PUBLIC_APP_URL` para a URL pública temporária.
5. `NEXT_PUBLIC_APP_URL` precisa ser a URL pública (https) do app: é a
   base da `notification_url` e da volta do pagamento. Sem ela o checkout
   recusa iniciar.
6. Para produção, ative as **credenciais de produção** (dados do negócio
   + termos) e troque o Access Token. No Netlify, cadastre as duas
   variáveis do Mercado Pago como secretas, só para Functions.
7. Teste ponta a ponta: compre um pacote, veja o *Histórico de
   notificações* no painel do Mercado Pago, os logs de Functions no Netlify
   e a linha em `payments` com `provider_payment_id` preenchido.
8. Para anúncios, cadastre o domínio raiz no [Google AdSense](https://adsense.google.com/),
   copie o ID de cliente (`ca-pub-...`) para `NEXT_PUBLIC_ADSENSE_CLIENT` e
   crie um bloco de anúncio **Display** (responsivo) para
   `NEXT_PUBLIC_ADSENSE_SLOT` — nos dois sites da Netlify. Depois:
   - confira `https://confirmapresenca.com.br/ads.txt` (gerado no build do
     marketing; vale também para o subdomínio do app);
   - em AdSense → *Privacidade e mensagens*, ative a mensagem de
     consentimento (obrigatória para visitantes do Espaço Econômico
     Europeu/Reino Unido; não exige código no site);
   - a política de privacidade (`/privacidade`) já cita os cookies do
     AdSense — revise o texto com quem cuida do jurídico.
   Sem `NEXT_PUBLIC_ADSENSE_CLIENT`, o `<AdSlot />` não renderiza nada —
   útil para não precisar de conta de AdSense em dev.

## Fluxo anti-penetra (Fase 2)

Ativado por evento, no toggle "Modo anti-penetra" do formulário de evento
(`events.anti_penetra`). Com o modo desligado, nada do que segue roda — sem
QR, sem link de validação, sem overhead.

**1. Emissão da credencial.** Quando alguém confirma presença
(`POST /api/rsvp/:public_token/confirm`) num evento com `anti_penetra=true`,
o servidor cria uma linha em `credentials` por pessoa (titular + cada
acompanhante), com um `qr_token` opaco (`nanoid`, 21 chars). O mesmo
acontece se a resposta for alterada para "sim" depois
(`PATCH .../response/:guestToken`). Se alguém confirmou antes de o
organizador ligar o anti-penetra, a credencial é emitida ao salvar o evento
com o modo ligado (`backfillCredentials`) e, se faltar, sob demanda na
página de credencial (`ensureCredential` em
`apps/app/src/lib/credentials.ts`) — ninguém fica com confirmação mas sem
ingresso. O contrário também vale: só quem está confirmado recebe QR
(trigger `credentials_enforce_confirmed`), e quem desiste ou tem o convite
cancelado tem o QR revogado na hora.

**2. Credencial do convidado —** `/e/:public_token/credencial/:guestToken`.
Mostra o QR de cada pessoa confirmada do grupo (o QR é renderizado como
PNG **no servidor**, com o pacote `qrcode` — funciona mesmo sem JavaScript
no celular do convidado), um botão para baixar a imagem e outro para
imprimir (CSS de impressão: uma credencial por bloco, sem botões). O
organizador abre a mesma página pelo link "credencial (imprimir)" na lista
de convidados — é assim que quem não tem celular/WhatsApp recebe o QR.

**3. Link da portaria.** No painel do evento (seção "Controle de acesso"),
o organizador gera um link temporário
(`POST /api/events/:id/validator-link`, tabela `access_links`,
`kind='validator'`) e compartilha com quem vai ficar na porta — por link,
QR ou abrindo direto (`/v/:linkToken`). Dá pra ter **vários links ativos ao
mesmo tempo** (um por portão, por exemplo — ver Fase 3), cada um com um
rótulo opcional; revogação é individual
(`POST /api/access-links/:id/revoke`) ou em bloco
(`.../validator-link/revoke`, revoga todos os links do evento de uma vez).
O acesso é anônimo, autorizado só pela posse do token — mesmo modelo de
confiança do link público de RSVP.

**4. Validação na porta —** `/v/:linkToken`. Tela de câmera contínua
(`html5-qrcode`) otimizada pra celular. A cada QR lido, chama
`POST /api/validate/:linkToken/checkin`, que roda a função Postgres
`checkin_credential`. O resultado vira uma tela cheia colorida (verde =
liberado, amarelo = já utilizado, vermelho = inválido ou link
expirado/revogado), com vibração/beep de feedback e um botão "Próximo" pra
voltar a escanear.

**Entrada manual (opcional, desligada por padrão).** Com
`events.allow_manual_checkin` (chave "Permitir entrada manual na portaria"
no formulário, só com anti-penetra), a portaria ganha a aba "Buscar por
nome": `GET /api/validate/:linkToken/search?q=` (função
`checkin_search`: mín. 3 letras, até 5 resultados, só quem tem credencial
ativa/usada — a portaria nunca recebe a lista inteira) e
`POST /api/validate/:linkToken/checkin-manual` (função `checkin_manual`:
consome a **mesma** credencial do QR, atômica, com
`credentials.checkin_method = 'manual'`). Antes de liberar, a tela pede para
conferir um documento com foto. O painel e o CSV (coluna `entrada`)
separam entradas por QR e manuais.

**5. Atomicidade do check-in.** `checkin_credential` é `security definer` e
faz um único
`update credentials set status = 'used' ... where status = 'active'
returning *`. Como o `update` só "ganha" a linha para uma transação por vez,
duas leituras simultâneas do mesmo QR (dois celulares na porta, por
exemplo) não conseguem as duas retornar `valid` — a segunda cai no ramo
`already_used`. A função tem `EXECUTE` revogado de `public`/`anon` e
concedido só a `service_role`: mesmo conhecendo os dois tokens, não dá pra
chamá-la direto pela API REST do Supabase, só através da nossa própria rota.

**6. Painel do organizador.** A seção "Controle de acesso" mostra
confirmados x presentes ao vivo (polling a cada 5s,
`GET /api/events/:id/checkin-stats`), e a lista de convidados ganha o
status da credencial (válida/usada/revogada) com ações de revogar/reemitir
(`POST /api/credentials/:id/revoke|reissue`) — reemitir invalida o QR
antigo e gera um novo. Quando a credencial foi usada, o painel mostra o
horário do check-in e, se o link de validação tinha rótulo, por qual
portão a pessoa entrou (`credentials.checked_in_by` guarda o token do
link; o rótulo é resolvido no servidor a partir dele).

## Painel do organizador (Fase 3)

**Busca e filtros.** A lista de convidados (`/events/:id`) filtra por nome
(`?q=`, `ilike` no servidor), por resposta (confirmado/pendente/recusado) e,
em eventos com anti-penetra, por status da credencial (válida/usada/
revogada) — tudo via `GET /api/events/:id/guests`, com debounce no client.
Cada linha mostra se é titular ou acompanhante (e de quem), a resposta, e
quando aplicável, o status da credencial e o horário do check-in.

**Exportar CSV —** `GET /api/events/:id/export`. Gera o CSV **na mão** (sem
biblioteca — `apps/app/src/lib/csv.ts`), com BOM UTF-8 para abrir certo no
Excel. Colunas: `nome, tipo, titular_de, contato, resposta,
credencial_status, presente, checkin_em`. Autenticado com o client
vinculado à sessão (não o service role), então RLS garante que só o dono do
evento exporta. Nome do arquivo: `convidados-{slug-do-titulo}.csv`. O botão
no painel baixa via `fetch` + `Blob` (não um `<a href>` direto) só para
poder mostrar um toast de sucesso/erro.

**Editar e cancelar** já existiam desde a Fase 1
(`PATCH /api/events/:id`, `POST /api/events/:id/cancel`). O que a Fase 3
adiciona: se a edição reduz `max_people` abaixo do total já confirmado, a
resposta inclui um aviso (`warning.code = "OVER_CAPACITY"`), mostrado como
toast — **ninguém é removido**, e novas confirmações simplesmente ficam
bloqueadas até a lista caber de novo (a checagem de lotação do RSVP já
cobria isso desde a Fase 1, sem precisar de código novo).

**Múltiplos validadores.** `access_links` ganhou a coluna `label`
(migração `20260726000000_access_links_label.sql`). Criar um link novo não
revoga mais os existentes — dá pra ter quantos quiser ativos ao mesmo
tempo, cada um com um rótulo livre ("Portão A", "Entrada VIP"), revogados
individualmente ou todos de uma vez.

**Toasts.** Sistema próprio e leve (`apps/app/src/components/ui/Toast.tsx`,
~70 linhas, sem dependência nova), montado uma vez no layout raiz — qualquer
Client Component chama `useToast().success/error/info(mensagem)`. Usado em:
salvar/editar evento, cancelar evento, gerar/revogar link de validação,
revogar/reemitir credencial, exportar CSV.

## Monetização (Fase 4)

**Princípio que não é negociável: o anti-penetra é grátis.** O plano free
cobre até 30 pessoas por evento, QR + validação na porta inclusos, e exibe
anúncios na página pública. O que é pago são **add-ons por evento** — não
existe assinatura nem plano "premium" que desbloqueie o anti-penetra.

**1. Catálogo.** `packages/pricing` define os add-ons à venda
(`PURCHASABLE_ADDONS`): `scale` (mais convidados, em pacotes de
60/150/300/1.000 pessoas), `remove_ads` e `whatsapp` (R$ 4,99 cada). Preços em
centavos. Todo `scale` ativo já inclui `remove_ads` e `whatsapp`
(`INCLUDED_WITH_SCALE`; checar direito a um recurso sempre com
`addonsGranting`/`hasActiveAddon`, nunca só pelo add-on avulso). Upgrade de
pacote cobra só a diferença do que o evento já pagou pelos `scale` ativos
(`scaleUpgradeCents`, mínimo `MIN_UPGRADE_CENTS`). Pacotes antigos
(50/100/200/500) continuam valendo: o banco lê o `people_limit` gravado.
Revisão de preços frente aos concorrentes em 12/2026. `custom_domain` saiu de venda (não há roteamento de domínio) —
continua no tipo `AddonId` e no banco só para ler compras antigas.

**2. Checkout —** `POST /api/checkout/:eventId`. Autenticado, dono do
evento (checado via RLS). O client manda só o add-on e o pacote; preço e
limite saem do catálogo. Recusa comprar o que o evento já tem (pacote ≤
teto atual, add-on já ativo) e limita a 5 checkouts abertos por evento em
10 minutos (`RATE_LIMITED`). Grava a **intenção** em `payments` (service
role; `checkout_id = id`) com evento, add-on, pacote e valor, e cria a
*preference* no Mercado Pago com `external_reference = <id da intenção>`.
O `init_point` só é aceito (no servidor e de novo no navegador) se for
https em `mercadopago.com.br`/`mercadopago.com`. A volta (`back_urls`) é
`/events/:id?checkout=<id>`.

**3. Webhook —** `POST /api/webhooks/mercadopago`, o único lugar onde um
add-on é ativado. A rota valida a assinatura `x-signature` (**obrigatória**;
sem `MERCADOPAGO_WEBHOOK_SECRET` responde 503 e não processa nada), rebusca
o pagamento na API do Mercado Pago com o nosso token e entrega essa
resposta para `applyPaymentNotification` (`apps/app/src/lib/payment-notifications.ts`):
   - Evento, add-on, pacote e valor vêm da intenção apontada pelo
     `external_reference` — nada do payload da notificação é usado.
   - Só libera se **valor e moeda pagos** baterem com a intenção (BRL, em
     centavos); divergência fica registrada e logada para revisão manual.
   - Cada tentativa de pagamento é uma linha em `payments` ligada ao
     checkout por `checkout_id` (o Checkout Pro aceita nova tentativa depois
     de um cartão recusado). `provider_payment_id` é `unique` e a primeira
     tentativa "reivindica" a intenção com update condicional, então
     notificações repetidas ou concorrentes não duplicam nada.
   - Aprovado → `event_addons` com `payment_id` (único: ativar de novo não
     duplica); `scale` sobe `events.max_people` (nunca desce) e tudo marca
     `is_paid=true`.
   - Estorno/contestação (`refunded`/`charged_back`) → cancela o add-on
     daquele pagamento e recalcula `is_paid`. Ninguém sai da lista: a
     lotação efetiva só passa a bloquear novas confirmações.
   - Falha transitória (API do Mercado Pago ou banco) responde 5xx para o
     Mercado Pago tentar de novo — tudo é idempotente.

**4. Enforcement do teto —** `lib/addons.ts`. `getPeopleCap` é o teto
contratado: `FREE_PEOPLE_LIMIT` (25, em `packages/pricing`) ou o maior
`people_limit` de um add-on `scale` ativo. `getEffectiveMaxPeople` é a
lotação que vale para o RSVP: o **menor** entre `events.max_people` e esse
teto. Criar ou editar um evento com `max_people` acima do teto responde
`PLAN_LIMIT` (402), e o formulário não oferece valores acima dele. O banco
repete as regras (migração `20261206000000_enforce_people_limit.sql`): o
dono não consegue subir `max_people` além do teto nem pela API REST do
Supabase, só escreve as colunas de `events` que o formulário usa
(permissão por coluna — `is_paid` é exclusivo do webhook), e nenhuma confirmação passa da lotação — o
trigger trava a linha do evento, o que também elimina a corrida de duas
confirmações simultâneas na última vaga. Essas regras têm testes em
`supabase/tests/` (`pnpm db:test` com o banco local no ar), que rodam no CI.

**5. Anúncios —** `<AdSlot />` só renderiza com `NEXT_PUBLIC_ADSENSE_CLIENT`
configurado. Onde aparece:

| Onde | Some quando |
|---|---|
| `/e/:public_token` (convidado) | o evento tem `remove_ads` ativo |
| `/dashboard` e página do evento (fim da página) | o organizador tem um **evento vigente** com `remove_ads` ativo (`organizerIsAdFree`, `apps/app/src/lib/ads.ts`) |
| Marketing: `/blog` (depois do 3º post) e cada post (antes da 3ª seção e no fim) | — |

"Vigente" = evento ativo com data a partir de 24h atrás (`EVENT_GRACE_MS`):
passou a festa (ou o evento foi cancelado, ou a remoção estornada), os
anúncios voltam ao painel. A checagem usa o client autenticado — o RLS
garante que ninguém herda a remoção de outro organizador.

Nunca há anúncio em formulários (criar/editar evento), login, diálogos de
pagamento, credencial do convidado, portaria (`/v/:linkToken`) nem nas
páginas de conversão do marketing (home, preços, contato) — telas de ação,
onde clique acidental atrapalha e a política do AdSense não recomenda.
O bloco tem rótulo "Publicidade", reserva altura (sem salto de layout) e
some se o AdSense não tiver anúncio para servir. O script carrega
assíncrono, sem atrasar a página. No marketing ele fica no `<head>` de
**todas** as páginas (o AdSense procura o código na home para verificar o
site), mas só há anúncio onde existe `<AdSlot />` — por isso os
**Anúncios automáticos ficam desligados** no painel do AdSense. No app, o
script só carrega junto com o `<AdSlot />`.

**6. Upsell e painel.**
   - **Formulário do evento** (`EventForm.tsx`): pedir mais pessoas que o
     teto não trava o campo — abre `ScaleUpsellCard` com os pacotes e o
     recomendado para o número pedido (acima de 500, contato). O botão vira
     "Criar evento e liberar N vagas · R$ X" e sempre há a saída "Criar com
     25 vagas grátis"/"Agora não". Antes de pagar, `CheckoutReviewSheet`
     (diálogo acessível) resume evento, vagas, valor e a nota de segurança.
     O evento é salvo **no teto atual** antes de ir ao Mercado Pago, então
     desistir não perde nada; quem sobe o limite é o webhook.
   - **Página do evento:** `CapacityCard` mostra a lotação e avisa quando
     faltam 20% (mínimo 3) das vagas ou lotou — sugerindo Editar se o
     organizador só reduziu o próprio limite, ou os pacotes, se já está no
     teto. `PlanPanel` (Plano do evento) usa a mesma revisão antes de cada
     compra.
   - **Volta do pagamento:** `CheckoutReturn` lê `?checkout=<id>` e consulta
     `GET /api/events/:id/checkout-status`, que só diz "aprovado" quando o
     webhook já ativou o add-on — o `status` que o Mercado Pago põe na URL
     é ignorado. Estados: confirmando, aprovado, aguardando (Pix) e
     recusado, com "gerar novo pagamento"/"tentar de novo".
   - `GET /api/events/:id/billing` devolve add-ons e o histórico de
     pagamentos já notificados (checkouts abandonados não aparecem), via
     RLS.
   - **Ofertas de remover anúncios e WhatsApp:** `ShareLinkCard` mostra a
     oferta de tirar anúncios **só depois de copiar o link** (com uma
     miniatura da página do convidado); `WhatsAppOffer` ocupa a seção do
     WhatsApp com a prévia da mensagem e o envio travado. Ambas abrem
     `AddonReviewSheet` antes do pagamento.

Prints das telas em `docs/preview-upsell/` (vagas) e `docs/preview-addons/` (anúncios e WhatsApp).

**7. Funil de venda —** tabela `funnel_events` (migração
`20261208000000_funnel_events.sql`). Etapas: `shown`, `clicked`,
`dismissed` (gravadas pelo client via `POST /api/funnel`, zod + RLS) e
`checkout_started` (gravada por `POST /api/checkout/:eventId`). Locais
(`placement`): `copy_link`, `whatsapp_section`, `plan_panel`, `event_form`,
`capacity_card`. O pagamento **não** é gravado aqui: conversão se mede
juntando com `payments`/`event_addons`, que só o webhook escreve.
O organizador só grava em nome próprio (`owner_id` vem do JWT) e em eventos
dele, não altera nem apaga, e há limite de 60 registros/minuto (`RS429`).

Regras para a oferta não virar incômodo:
   - nunca abre sozinha: aparece depois de uma ação (copiar o link) ou como
     conteúdo da própria seção; nada em cima da tela;
   - `shown` conta uma vez por aba (e o do WhatsApp só quando a seção entra
     na tela);
   - "Agora não" grava `dismissed` e a oferta não volta para aquele evento,
     em nenhum aparelho (a página lê os `dismissed` do evento); a compra
     continua disponível no Plano do evento;
   - nada aparece em evento cancelado nem para convidados/portaria.

Conversão por oferta (SQL editor, como `postgres`):

```sql
select f.addon, f.placement,
       count(distinct f.event_id) filter (where f.step = 'shown')            as viram,
       count(distinct f.event_id) filter (where f.step = 'clicked')          as clicaram,
       count(distinct f.event_id) filter (where f.step = 'checkout_started') as foram_pagar,
       count(distinct a.event_id)                                            as pagaram
  from public.funnel_events f
  left join public.event_addons a
    on a.event_id = f.event_id and a.addon = f.addon and a.payment_id is not null
 where f.created_at > now() - interval '30 days'
 group by 1, 2
 order by 1, 2;
```

## Site de marketing (Fase 5)

`apps/marketing` é indexável de propósito — o oposto do `apps/app`. Roda em
`http://localhost:3001` / `confirmapresenca.com.br`.

**Páginas.** `/` (landing focada no anti-penetra: proposta de valor, 3
passos de "como funciona", casos de uso, FAQ), `/precos` (comparativo
Free x add-ons, usando `@rsvp/pricing` — o mesmo catálogo que o checkout
real usa, então a página nunca desalinha do preço cobrado), `/blog` e
`/blog/:slug` (posts em markdown), `/sobre`, `/contato` e `/privacidade`
(LGPD + cookies do AdSense).

**Blog.** Cada post é um arquivo `.md` em `apps/marketing/content/blog/`
com frontmatter processado por `gray-matter` + `marked`
(`apps/marketing/src/lib/blog.ts`) — sem MDX, sem build step extra:

```yaml
title: "..."          # H1, compartilhamento e JSON-LD
seoTitle: "..."       # opcional: <title> curto (máx. 40; sem ele vale title)
description: "..."    # meta description e linha fina do post
date: "2026-12-06"    # publicação
updated: "2026-12-06" # opcional: última revisão (dateModified, sitemap)
tags: ["casamento", "rsvp"]  # posts relacionados ("Continue lendo")
```

Markdown com GFM: tabelas, citações (modelos de mensagem) e checklists
(`- [ ]`) têm estilo próprio. Cada post mostra tempo de leitura, CTA para o
app, até 3 posts relacionados e `BlogPosting` + `BreadcrumbList` em JSON-LD.
Para adicionar um post, é só criar o `.md` — `generateStaticParams` e o
`sitemap.ts` pegam automaticamente.

Regras de texto: escreva para quem organiza o evento (guia prático,
intenção de busca clara), com links internos entre posts; não descreva
como o produto é construído nem prometa recurso que ele não tem; nada de
jargão interno (add-on, tier, upsell) no texto público.

**SEO técnico.**
- `apps/marketing/src/lib/seo.ts` → `buildMetadata()` gera canonical,
  OpenGraph e Twitter card consistentes a partir de `{title, description,
  path}` — usado em toda página, inclusive posts do blog (com
  `type: "article"` e `publishedTime`).
- Imagem OG **dinâmica e compartilhada**: `apps/marketing/src/app/api/og/route.tsx`
  usa `next/og` (`ImageResponse`) pra gerar a imagem na hora, parametrizada
  por `?title=`/`?eyebrow=` — evita ter um arquivo de imagem estático por
  página ou por post.
- `sitemap.ts` enumera as rotas estáticas + todos os posts do blog;
  `robots.ts` libera tudo (`allow: "/"`) e aponta pro sitemap — o oposto
  do `robots.ts` do `apps/app`.
- JSON-LD: `Organization` no layout raiz (toda página), `FAQPage` na
  landing, `BlogPosting` + `BreadcrumbList` em cada post — via um
  componente `<JsonLd />` simples (`<script type="application/ld+json">`).
- Canonicals sempre usam `NEXT_PUBLIC_MARKETING_URL`, nunca
  `NEXT_PUBLIC_APP_URL` — os dois domínios nunca se confundem nos metadados.

**Analytics sem cookies.** `apps/marketing/src/components/Analytics.tsx`
só injeta o script (compatível com Plausible) quando
`NEXT_PUBLIC_ANALYTICS_ID` está configurado — em branco, nenhum script de
terceiro carrega, nem em dev. Os 4 CTAs "Criar evento grátis" (header,
landing x2, `/precos`) passam por um `<CtaButton />` que dispara
`trackEvent("cta_create_event", ...)` (ou `cta_pricing_free` na página de
preços) antes de navegar pro app.

## Add-on WhatsApp (Fase 5)

Facilita reenviar o link (ou o QR individual, se o evento tem
anti-penetra) de um convidado já confirmado por WhatsApp — sem API paga,
sem envio automático em massa. `wa.me` só abre o WhatsApp com a mensagem
pronta; quem dispara ainda é uma pessoa, num clique.

- **Add-on pago por padrão**, seguindo o mesmo mecanismo da Fase 4
  (`event_addons.addon = 'whatsapp'`, comprado via `PlanPanel` →
  `POST /api/checkout/:eventId` → webhook ativa). Pra tratar como grátis
  em vez de pago, é só remover o gate `hasActiveAddon(..., "whatsapp")` em
  `apps/app/src/app/events/[id]/page.tsx` — não existe uma flag de
  ambiente separada pra isso, de propósito, pra não duplicar o mecanismo
  de add-ons com um sistema de feature flags paralelo.
- **Template editável** por evento (`events.whatsapp_message_template`,
  `PATCH /api/events/:id`). Placeholders `{evento}`, `{data}`, `{link}`,
  `{nome}`
  resolvidos em `apps/app/src/lib/whatsapp.ts`
  (`renderWhatsAppTemplate`). Sem template salvo, usa
  `DEFAULT_WHATSAPP_TEMPLATE`.
- **Link individual quando dá.** Se o evento tem `anti_penetra` e o
  convidado já confirmou (`response = 'yes'`), o `{link}` aponta pra
  credencial dele (`/e/:public_token/credencial/:guestToken`) — o "link de
  confirmação individual" de verdade. Caso contrário, cai no link público
  geral do evento.
- **Telefone best-effort.** `buildWhatsAppUrl` extrai só os dígitos de
  `guests.contact`; se sobrar um número plausível (8+ dígitos), monta
  `https://wa.me/<numero>?text=...`; senão, cai em `https://wa.me/?text=...`
  (o WhatsApp abre do mesmo jeito, com a mensagem pronta — só sem
  destinatário pré-selecionado).
- **Em massa** = a lista de convidados com contato preenchido, cada um com
  seu próprio botão "Abrir WhatsApp" já com o link certo — não existe um
  disparo único que manda pra todo mundo de uma vez (isso exigiria a
  WhatsApp Business API, fora do escopo desta fase).

## Convites por lista

Além do link aberto, o evento pode usar **lista de convidados**
(`events.invite_mode = 'list'`): o organizador cadastra quem vai (um a um
ou colando `Nome, telefone`), com uma cota de acompanhantes por convite, e
cada convidado recebe um link pessoal `/c/:guestToken` para confirmar. O
organizador também confirma, recusa, cancela ou gera link novo no painel —
para quem não tem WhatsApp. O anti-penetra continua valendo: QR só para
quem está confirmado, revogado na hora se a pessoa desiste ou o convite é
cancelado. Regras garantidas no banco (migração
`20261209000000_invite_list.sql`); especificação e próximas etapas em
[`docs/convites-por-lista.md`](docs/convites-por-lista.md). O envio pelo
WhatsApp, no modo lista, continua no add-on `whatsapp` (com `{nome}` e o
link pessoal); sem ele, o organizador copia o link de cada convite.

Nos dois modos, o evento pode **perguntar a idade** (`events.ask_age`):
cada pessoa informa a idade na data do evento (não a data de nascimento —
menos dado pessoal, sobretudo de crianças), e o painel mostra adultos x
crianças até a idade escolhida (`child_age_limit`, padrão 5) entre os
confirmados; o CSV ganha as colunas `idade` e `faixa`.

## Calculadoras de evento

Seção pública `/calculadoras` no site de marketing: churrasco, festa
infantil, bebidas, quantos convidados vão, casamento e chá de fraldas, cada
uma com página interativa e — churrasco, festa infantil, bebidas e
casamento — páginas pré-calculadas para alguns números
(`/calculadoras/churrasco/para-20-pessoas`; só os N listados em
`apps/marketing/src/lib/calc-pages.ts`, o resto é 404). As pré-calculadas
são `noindex, follow` e ficam fora do sitemap: o texto é quase igual ao da
calculadora principal e o AdSense recusou o site por "conteúdo de baixo
valor" com elas indexadas. Objetivo: tráfego
orgânico, receita de anúncio e, principalmente, levar quem calculou a criar
a lista de confirmação.

- **Lógica** em `packages/calc` (`@rsvp/calc`): funções puras com as
  premissas em constantes nomeadas no topo de cada arquivo, preços de
  referência em `precos.ts` (`PRECOS_REFERENCIA`, mostrado em toda página —
  atualize a data ao revisar os valores). Testes: `pnpm --filter @rsvp/calc test`.
- **Páginas** estáticas com o resultado inicial já no HTML; o recálculo roda
  no navegador. Texto (intro, "como calculamos", FAQ) escrito uma vez por
  calculadora em `calc-pages.ts` e montado com os números do cálculo.
  JSON-LD `WebApplication`, `FAQPage` e `BreadcrumbList`; imagem OG com o
  destaque; as principais no `sitemap.xml`. Até 3 anúncios por página, nunca entre o
  resultado e o convite para criar a lista.
- **Deep link**: "Criar lista de confirmação" abre
  `app/events/new?tipo=…&convidados=…&origem=calc-<tipo>&calc=<base64url>`.
  O formulário pré-preenche título e número de pessoas (limitado ao teto do
  plano — a oferta de mais vagas só aparece se o organizador aumentar o
  campo). Ao salvar, a API decodifica e saneia `calc` e grava
  `events.calc_snapshot` + `events.calc_origem` (migração
  `20261210000000_calc_snapshot.sql`; só no insert, sem grant de update).
- **Painel do evento**: com snapshot, o card "Lista de compras" mostra o
  cálculo original e recalcula para os confirmados (usando adultos x
  crianças se o evento pergunta a idade de todos); sem snapshot, leva à
  calculadora.
- **Posts do blog** ligados a cada calculadora em
  `apps/marketing/src/content/calc-posts.ts` — os slugs da pauta já estão
  listados e aparecem sozinhos quando o post é publicado com esse slug.
- **Métricas** (Plausible, sem cookies): `calc_view`, `calc_submit`,
  `calc_share`, `calc_rsvp_click`, `calc_related_post_click`. A conversão
  em evento criado se mede no banco:
  `select calc_origem, count(*) from events where calc_origem is not null group by 1`.

## Funcionalidades entregues

- Organizador autentica com Google, cria/edita/cancela eventos, faz upload de
  imagem de capa (Supabase Storage) e acompanha confirmados/pendentes com
  busca por nome.
- Convidados confirmam presença por um link público (`/e/:public_token`),
  podem adicionar acompanhantes, e a lotação (`max_people`) é validada no
  servidor (`LIMIT_REACHED`).
- Convidados podem atualizar ou recusar a resposta depois, através do token
  individual salvo no navegador ao confirmar.
- Modo anti-penetra: emissão de credencial por QR, credencial pública para o
  convidado baixar, link de validação temporário para a portaria, leitor de
  câmera com check-in atômico, e contagem confirmados x presentes ao vivo no
  painel.
- Painel do organizador: busca e filtros na lista de convidados, exportação
  em CSV, aviso ao reduzir a lotação abaixo do já confirmado, múltiplos
  links de validador simultâneos com rótulo, e toasts de sucesso/erro nas
  ações.
- Monetização: plano free (30 pessoas, anti-penetra grátis, com anúncios) e
  add-ons pagos via Mercado Pago (mais convidados, remover anúncios,
  convite por WhatsApp), checkout + webhook idempotente,
  enforcement do teto, AdSense condicional, e seção de plano/upgrade no
  painel.
- Site de marketing indexável: landing, preços, blog em markdown com SEO
  técnico completo (metadata, OG dinâmico, sitemap, robots, JSON-LD) e
  analytics sem cookies.
- Add-on de convite por WhatsApp: template editável, link individual (QR)
  quando o evento tem anti-penetra, envio em massa manual via `wa.me`.
- Convites por lista: o organizador cadastra os convidados, cada um
  confirma por um link pessoal com cota de acompanhantes, e o organizador
  pode responder no lugar de quem não tem WhatsApp.

Fora de escopo por enquanto: envio automático em massa por WhatsApp (exige
WhatsApp Business API) e domínio próprio (o add-on `custom_domain` saiu de
venda até existir roteamento de DNS/certificado).

## Limitações conhecidas

- Revogar/reemitir uma credencial não notifica o convidado — a página de
  credencial dele simplesmente passa a mostrar o novo estado na próxima
  visita.
- `guests.contact` é texto livre (pode ser e-mail, não só telefone) — o
  botão de WhatsApp extrai dígitos e faz o melhor esforço; se não sobrar
  um número plausível, o link abre o WhatsApp sem destinatário
  pré-selecionado em vez de falhar silenciosamente.
- Posts do blog são arquivos versionados no repositório — publicar um post
  novo passa por um deploy, não existe um painel de CMS. Deliberado nesta
  fase: mantém o conteúdo do blog no controle de versão, sem infra extra.

## Próximos passos

Nada do que vem depois do MVP (Fases 0–5) deve ser iniciado sem antes
rodar um evento-piloto real e olhar os dados — ver
[`docs/BACKLOG.md`](docs/BACKLOG.md) para as frentes de evolução
avaliadas (validação offline na porta, WhatsApp Business API, B2B/
white-label, extras de RSVP, e mais) e a ordem de prioridade sugerida.
