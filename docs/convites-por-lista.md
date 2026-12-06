# Convites por lista

Especificação do fluxo em que **o organizador cadastra os convidados** e cada
um recebe um link pessoal para confirmar. É o inverso do fluxo atual (link
aberto), em que quem recebe o link informa o próprio nome. Também cobre a
resposta dada pelo organizador no lugar do convidado (quem não tem WhatsApp),
a entrada manual na portaria e a idade dos convidados.

Requisito inegociável: **o anti-penetra continua valendo.** Só entra quem
está confirmado na lista, com um QR (ou entrada manual) de uso único por
pessoa.

## Decisões de produto

| Tema | Decisão |
|---|---|
| Modo do evento | `invite_mode`: `open` (link aberto, como hoje — padrão) ou `list` (lista de convidados). No modo lista, o link aberto não aceita nomes novos. |
| Acompanhantes | Cota por convite (`companions_allowed`, 0–10), com padrão no evento (`default_companions`). O convidado informa os nomes até a cota. Convite sem cota (quem confirmou pelo link aberto antes de o evento virar lista) usa o padrão do evento. |
| Resposta pelo organizador | O organizador confirma, recusa ou cancela no painel, por pessoa. `responded_by` registra quem respondeu. |
| Recusou × cancelado | "Recusou" (`response = 'no'`) o convidado pode desfazer pelo link. "Cancelado" (`cancelled_at`) trava o convite até o organizador reabrir. |
| Lotação | Conta só confirmados (como hoje). Crianças contam. Organizador não fura a lotação nem o teto do plano. |
| Quem não tem WhatsApp | Organizador confirma por ele e entrega o QR impresso/baixado. Entrada manual na portaria como exceção. |
| Entrada manual | Desligada por padrão (`allow_manual_checkin`). Busca por nome (mín. 3 letras, máx. 5 resultados, só quem tem credencial). Consome a mesma credencial do QR, atômica, marcada como `manual`. |
| Idade | Opcional por evento (`ask_age` + `child_age_limit`). Pergunta a **idade na data do evento**, não a data de nascimento (LGPD: menos dado de criança). |
| Preço | Modo lista, resposta pelo organizador, credencial imprimível e entrada manual são **grátis** (anti-penetra é grátis por princípio). Envio pelo WhatsApp (`wa.me`) continua **todo no add-on `whatsapp`** — sem ele, só "Copiar link". |

## Etapas

1. **Banco** — feito (complementada na etapa 2 com as regras 8 e 9): migração `20261209000000_invite_list.sql`, testes em
   `supabase/tests/database/invite_list.test.sql` e corrida da cota em
   `supabase/tests/db-integration.sh`.
2. **Modo lista** — feito: rotas, tela do organizador e página do
   convidado (detalhes abaixo).
3. **Credencial imprimível e entrada manual na portaria** — feito.
4. **Idade e crianças** — feito: opção, campo no RSVP, relatório e CSV.

## 1. Banco (feito)

Colunas novas (todas com padrão — compatível com o código em produção):

- `events`: `invite_mode`, `default_companions`, `allow_manual_checkin`,
  `ask_age`, `child_age_limit` — no grant por coluna do organizador.
- `guests`: `companions_allowed`, `cancelled_at` (só no titular),
  `responded_by`, `age`.
- `credentials`: `checkin_method` (`qr` | `manual`).

Regras garantidas no banco (o fluxo público usa a service role, sem RLS):

| Regra | Onde | Erro |
|---|---|---|
| Modo lista: só o organizador cria titular | `guests_enforce_invite` | `RS403` |
| Titular em modo lista herda `default_companions` | `guests_enforce_invite` | — |
| Cota de acompanhantes (trava o titular — sem corrida) | `guests_enforce_invite` | `RS422` |
| Acompanhante do mesmo evento, sem acompanhante de acompanhante | `guests_enforce_invite` | `23503`/`23514` |
| Convite cancelado não confirma | `guests_enforce_invite` | `RS410` |
| Fluxo público não mexe em cota nem cancelamento | `guests_enforce_invite` | `42501` |
| `responded_by` preenchido pelo papel de quem escreve | `guests_enforce_invite` | — |
| Saiu de "confirmado" → QR ativo revogado (vale também no modo aberto) | `guests_after_change` | — |
| Cancelar convite desconfirma titular e acompanhantes | `guests_enforce_invite` + `guests_after_change` | — |
| Entrada manual atômica, só com a opção ligada | `checkin_manual(guest_id, link_token)` | resultado `manual_disabled` |
| Busca por nome limitada | `checkin_search(link_token, query)` | resultado `query_too_short` |

`checkin_manual`/`checkin_search` são `security definer`, com `EXECUTE` só
para a `service_role`. Resultados de `checkin_manual`: `valid`,
`already_used`, `not_confirmed`, `invalid`, `manual_disabled`,
`link_invalid`.

Mudança de comportamento no modo aberto: antes, quem mudava de "vou" para
"não vou" continuava com o QR ativo. Agora ele é revogado; ao reconfirmar, o
app emite um novo (`ensureCredential` ignora credenciais revogadas).

## 2. Modo lista (feito)

Rotas do organizador (client autenticado + RLS, `zod` em todo body):

- `POST /api/events/:id/invites` — um convite ou lote (até 200): nome,
  telefone opcional (normalizado para `+55...`), cota opcional.
- `PATCH /api/events/:id/invites/:guestId` — nome, telefone, cota.
- `POST /api/events/:id/invites/:guestId/response` — confirmar/recusar por
  pessoa, com nomes dos acompanhantes; ao confirmar, emite o QR.
- `POST /api/events/:id/invites/:guestId/cancel` — cancela (ou reabre).
- `POST /api/events/:id/invites/:guestId/new-link` — troca o `guest_token`.

Rota pública (service role, posse pelo `guest_token` do titular, só em
evento em modo lista):

- `POST /api/rsvp/invite/:guestToken` — responder o convite. A página
  `/c/:guestToken` lê o convite direto no servidor.

As duas pontas usam `respondToInvite` (`apps/app/src/lib/invites.ts`), que
pré-checa lotação/cota para dar mensagem clara e chama a RPC
`respond_invite` (titular + acompanhantes numa transação; acompanhantes
mantêm a vaga — e o QR — pelo nome; vaga renomeada tem o QR antigo
revogado). Em modo lista, as rotas antigas `.../confirm` e
`.../response/:guestToken` respondem `INVITE_ONLY`.

Também nesta etapa (banco): credencial só para quem está confirmado
(`credentials_enforce_confirmed`, `RS412`). Antes, a página da credencial
emitia QR novo para quem tinha desistido.

`dbWriteError()` traduz `RS403` → `INVITE_ONLY`, `RS410` →
`INVITE_CANCELLED`, `RS422` → `COMPANION_LIMIT`.

Telas:

- Formulário do evento: "Como os convidados confirmam?" (link aberto / lista)
  e cota padrão.
- Página do evento (modo lista): adicionar convite, colar lista
  `Nome, telefone`, status por pessoa (pendente / confirmado por você /
  confirmado pelo convidado / recusado / cancelado), ações por pessoa
  (copiar link; WhatsApp só com o add-on; confirmar; recusar; cancelar;
  credencial), filtro "não responderam".
- Convidado `/c/:guestToken`: "Olá, Maria!", vou / não vou, nomes dos
  acompanhantes até a cota, QR depois de confirmar; "Convite cancelado"
  quando for o caso.
- WhatsApp (add-on): no modo lista, a seção lista os convites (titulares
  não cancelados) com o link pessoal; o template ganha `{nome}`. A oferta
  continua só no placement `whatsapp_section`; copiar um link pessoal não
  abre oferta (menos interrupção; pode entrar depois com o funil medido).

## 3. Credencial imprimível e entrada manual (feito)

- Credencial com CSS de impressão e "Baixar imagem".
- Portaria: aba "Buscar por nome" quando `allow_manual_checkin`; rotas
  `GET /api/validate/:linkToken/search?q=` e
  `POST /api/validate/:linkToken/checkin-manual`, que só chamam as funções do
  banco.
- Relatório de check-in separa entradas por QR e manuais.

Como ficou:

- Formulário do evento: chave "Permitir entrada manual na portaria" (só
  aparece com anti-penetra; desligar o anti-penetra desliga a entrada
  manual).
- Portaria (`/v/:linkToken`): abas "Ler QR" / "Buscar por nome" (só com a
  opção ligada; trocar de aba desliga a câmera). Ao escolher a pessoa, a tela
  pede para conferir documento com foto antes de liberar. O resultado usa a
  mesma tela cheia do QR (`GateResult`), com "Presença não confirmada" para
  quem não está confirmado.
- Credencial: data/local do evento, botão "Imprimir" e CSS de impressão;
  no painel, link "credencial (imprimir)" para cada convite confirmado.
- Painel: "entrada manual" no horário de entrada da pessoa, contagem de
  entradas manuais no "Confirmados x presentes" e coluna `entrada` (qr /
  manual) no CSV.
- Salvar o evento com anti-penetra ligado emite o QR de quem já tinha
  confirmado sem credencial (`backfillCredentials`) — senão a busca por
  nome não os encontraria.

## 4. Idade e crianças (feito)

- Formulário do evento: "Perguntar a idade dos convidados" e "Contar como
  criança até N anos (inclusive)" — padrão 5 (`DEFAULT_CHILD_AGE_LIMIT`).
  Vale nos dois modos (link aberto e lista).
- Convidado: campo de idade (na data do evento) para si e para cada
  acompanhante — **obrigatório** no fluxo do convidado
  (`missingAgeError`, em `.../confirm` e `/api/rsvp/invite/:guestToken`).
  O organizador, respondendo no lugar dele, pode deixar em branco.
- Banco: `respond_invite` recebe `p_age` e `p_companion_ages` (alinhado aos
  nomes); idade não informada mantém a de quem continua na mesma vaga.
  Faixa 0–120 garantida pelo `check` de `guests.age`.
- Painel: card "Confirmados por idade" (adultos x crianças até N anos, e
  quantos sem idade); idade ao lado do nome na lista; colunas `idade` e
  `faixa` no CSV. Crianças continuam contando na lotação.
- Faixas (0–5 grátis, 6–10 meia) ficam para depois — guardar a idade em
  número permite recalcular se o corte mudar.

## Riscos aceitos

- **Link pessoal repassado:** quem recebe pode responder no lugar do
  convidado. O estrago é limitado à cota do convite; o organizador cancela ou
  gera um link novo.
- **Entrada manual:** qualquer um pode dizer um nome. Por isso é opcional,
  desligada por padrão, de uso único e registrada como manual.
- **Telefones de terceiros (LGPD):** aviso no cadastro; retenção/apagamento
  pós-evento segue o item de LGPD do backlog.
