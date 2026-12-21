import { createSupabaseServiceClient, generateToken } from "@rsvp/db";
import { apiError, apiOk, dbWriteError, internalError } from "@/lib/api-response";
import { missingAgeError, rsvpConfirmSchema } from "@/lib/validation";
import { ensureCredential } from "@/lib/credentials";
import { getEffectiveMaxPeople } from "@/lib/addons";

export async function POST(
  request: Request,
  { params }: { params: { public_token: string } },
) {
  const supabase = createSupabaseServiceClient();

  const { data: event, error: eventError } = await supabase
    .from("events")
    // "*": `ask_dietary` pode ainda não existir no banco (front e banco sobem
    // em paralelo).
    .select("*")
    .eq("public_token", params.public_token)
    .maybeSingle();

  if (eventError) {
    return internalError("/api/rsvp/[public_token]/confirm", eventError);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }
  if (event.status !== "active") {
    return apiError("EVENT_CANCELLED", "Este evento não está mais aceitando confirmações.", 409);
  }
  // Modo lista: só o organizador cria convidados (o trigger
  // guests_enforce_invite repete a regra no banco).
  if (event.invite_mode === "list") {
    return apiError("INVITE_ONLY", "Este evento é só para convidados da lista.", 403);
  }

  const body = await request.json().catch(() => null);
  const parsed = rsvpConfirmSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues.map((issue) => issue.message).join("; "),
      400,
    );
  }

  if (event.ask_age) {
    const message = missingAgeError([
      parsed.data.age,
      ...parsed.data.companions.map((c) => c.age),
    ]);
    if (message) return apiError("VALIDATION_ERROR", message, 400);
  }

  // Pré-checagem para responder rápido com LIMIT_REACHED. A garantia de
  // verdade é o trigger guests_enforce_capacity: ele trava a linha do evento
  // e reconta, então duas confirmações simultâneas na última vaga não passam
  // as duas.
  const { count: confirmedCount, error: countError } = await supabase
    .from("guests")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .eq("response", "yes");

  if (countError) {
    return internalError("/api/rsvp/[public_token]/confirm", countError);
  }

  const partySize = 1 + parsed.data.companions.length;
  let effectiveMaxPeople: number;
  try {
    effectiveMaxPeople = await getEffectiveMaxPeople(supabase, event.id, event.max_people);
  } catch (err) {
    return internalError("/api/rsvp/[public_token]/confirm", err);
  }

  if ((confirmedCount ?? 0) + partySize > effectiveMaxPeople) {
    return apiError(
      "LIMIT_REACHED",
      "Lotação máxima do evento atingida. Não há vagas suficientes para o grupo informado.",
      409,
    );
  }

  // Titular e acompanhantes num único insert: ou o grupo inteiro cabe, ou
  // nada é gravado. O id do titular é gerado aqui para os acompanhantes
  // poderem referenciá-lo no mesmo comando (a FK é checada no fim dele).
  const mainGuestId = crypto.randomUUID();
  const { data: partyRows, error: insertError } = await supabase
    .from("guests")
    .insert([
      {
        id: mainGuestId,
        event_id: event.id,
        name: parsed.data.name,
        contact: parsed.data.contact ?? null,
        age: event.ask_age ? (parsed.data.age ?? null) : null,
        // Restrições do grupo ficam no titular. Só manda a coluna quando o
        // evento pede (compatível com o banco antes da migração).
        ...(event.ask_dietary ? { dietary_restrictions: parsed.data.dietary || null } : {}),
        response: "yes" as const,
        guest_token: generateToken(),
      },
      ...parsed.data.companions.map((companion) => ({
        // Toda linha leva id explícito: num insert em lote o supabase-js
        // manda NULL para chaves ausentes em alguma linha.
        id: crypto.randomUUID(),
        event_id: event.id,
        main_guest_id: mainGuestId,
        name: companion.name,
        contact: null,
        age: event.ask_age ? (companion.age ?? null) : null,
        response: "yes" as const,
        guest_token: generateToken(),
      })),
    ])
    .select();

  if (insertError) {
    return dbWriteError("/api/rsvp/[public_token]/confirm", insertError);
  }

  const mainGuest = partyRows.find((row) => row.id === mainGuestId);
  if (!mainGuest) {
    return internalError("/api/rsvp/[public_token]/confirm", "titular ausente no retorno do insert");
  }
  const companions = partyRows.filter((row) => row.id !== mainGuestId);

  if (event.anti_penetra) {
    const partyGuestIds = partyRows.map((row) => row.id);

    // A credencial é um bônus sobre a confirmação já registrada — se a
    // emissão falhar, não desfazemos o RSVP. A credencial pode ser gerada
    // sob demanda depois (ver página de credencial pública).
    await Promise.all(
      partyGuestIds.map((guestId) =>
        ensureCredential(supabase, event.id, guestId).catch((err) => {
          console.error("Falha ao emitir credencial:", err instanceof Error ? err.message : err);
        }),
      ),
    );
  }

  return apiOk(
    {
      guest: mainGuest,
      companions,
    },
    { status: 201 },
  );
}
