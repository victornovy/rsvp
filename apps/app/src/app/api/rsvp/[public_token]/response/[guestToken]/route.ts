import { createSupabaseServiceClient } from "@rsvp/db";
import { apiError, apiOk, dbWriteError, internalError } from "@/lib/api-response";
import { rsvpResponseSchema } from "@/lib/validation";
import { ensureCredential } from "@/lib/credentials";
import { getEffectiveMaxPeople } from "@/lib/addons";

export async function PATCH(
  request: Request,
  { params }: { params: { public_token: string; guestToken: string } },
) {
  const supabase = createSupabaseServiceClient();

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, max_people, status, anti_penetra, invite_mode")
    .eq("public_token", params.public_token)
    .maybeSingle();

  if (eventError) {
    return internalError("/api/rsvp/[public_token]/response/[guestToken]", eventError);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }
  // Modo lista: o convidado responde pelo link pessoal
  // (/api/rsvp/invite/:guestToken), que não deixa trocar o nome cadastrado
  // pelo organizador.
  if (event.invite_mode === "list") {
    return apiError("INVITE_ONLY", "Responda pelo link pessoal do seu convite.", 403);
  }

  const { data: guest, error: guestError } = await supabase
    .from("guests")
    .select("*")
    .eq("guest_token", params.guestToken)
    .eq("event_id", event.id)
    .maybeSingle();

  if (guestError) {
    return internalError("/api/rsvp/[public_token]/response/[guestToken]", guestError);
  }
  if (!guest) {
    return apiError("NOT_FOUND", "Convidado não encontrado.", 404);
  }

  const body = await request.json().catch(() => null);
  const parsed = rsvpResponseSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues.map((issue) => issue.message).join("; "),
      400,
    );
  }

  // A resposta do titular vale para o grupo que ele confirmou: quem desiste
  // libera as vagas dos acompanhantes também (e o QR deles deixa de valer,
  // pelo trigger guests_after_change); quem volta a ir traz o grupo de volta.
  // Um link de acompanhante muda só a própria resposta.
  let companionIds: string[] = [];
  if (!guest.main_guest_id) {
    const { data: companions, error: companionsError } = await supabase
      .from("guests")
      .select("id, response")
      .eq("main_guest_id", guest.id)
      .eq("event_id", event.id);
    if (companionsError) {
      return internalError("/api/rsvp/[public_token]/response/[guestToken]", companionsError);
    }
    companionIds = (companions ?? []).map((c) => c.id);
  }
  const partyIds = [guest.id, ...companionIds];

  if (parsed.data.response === "yes" && guest.response !== "yes") {
    if (event.status !== "active") {
      return apiError("EVENT_CANCELLED", "Este evento não está mais aceitando confirmações.", 409);
    }

    const { count: confirmedCount, error: countError } = await supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("event_id", event.id)
      .eq("response", "yes");

    if (countError) {
      return internalError("/api/rsvp/[public_token]/response/[guestToken]", countError);
    }

    let effectiveMaxPeople: number;
    try {
      effectiveMaxPeople = await getEffectiveMaxPeople(supabase, event.id, event.max_people);
    } catch (err) {
      return internalError("/api/rsvp/[public_token]/response/[guestToken]", err);
    }

    // Acompanhantes que continuaram confirmados já estão na contagem.
    const { count: alreadyYes } = await supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .in("id", partyIds)
      .eq("response", "yes");
    const joining = partyIds.length - (alreadyYes ?? 0);

    if ((confirmedCount ?? 0) + joining > effectiveMaxPeople) {
      return apiError(
        "LIMIT_REACHED",
        "Lotação máxima do evento atingida. Não há vagas suficientes para o seu grupo.",
        409,
      );
    }
  }

  // Um único update para o grupo: se a última vaga acabar no meio (RS409 do
  // trigger guests_enforce_capacity), ninguém muda.
  const { error: partyError } = await supabase
    .from("guests")
    .update({ response: parsed.data.response })
    .in("id", partyIds);

  if (partyError) {
    // RS409 do trigger guests_enforce_capacity (corrida na última vaga) vira
    // LIMIT_REACHED.
    return dbWriteError("/api/rsvp/[public_token]/response/[guestToken]", partyError);
  }

  const details = {
    ...(parsed.data.name ? { name: parsed.data.name } : {}),
    ...(parsed.data.contact !== undefined ? { contact: parsed.data.contact } : {}),
  };
  const { data: updated, error: updateError } =
    Object.keys(details).length > 0
      ? await supabase.from("guests").update(details).eq("id", guest.id).select().single()
      : await supabase.from("guests").select("*").eq("id", guest.id).single();

  if (updateError) {
    return dbWriteError("/api/rsvp/[public_token]/response/[guestToken]", updateError);
  }

  if (event.anti_penetra && updated.response === "yes") {
    await Promise.all(
      partyIds.map((guestId) =>
        ensureCredential(supabase, event.id, guestId).catch((err) => {
          console.error("Falha ao emitir credencial:", err instanceof Error ? err.message : err);
        }),
      ),
    );
  }

  return apiOk({ guest: updated });
}
