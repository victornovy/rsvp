import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Guest } from "@rsvp/db";
import { apiError, companionLimitMessage, dbWriteError, internalError } from "@/lib/api-response";
import { getEffectiveMaxPeople } from "@/lib/addons";
import { ensureCredential } from "@/lib/credentials";
import { effectiveCompanionQuota } from "@/lib/companion-quota";

export interface InviteParty {
  /** Idade do titular (opção ask_age); nulo = não informada. */
  age: number | null;
  /**
   * Restrições alimentares do grupo (opção ask_dietary). `undefined` = não
   * mexe no que já estava; texto vazio apaga.
   */
  dietary?: string;
  companions: { name: string; age: number | null }[];
}

interface InviteEvent {
  id: string;
  status: string;
  max_people: number;
  anti_penetra: boolean;
  invite_mode: string;
  default_companions: number;
}

/**
 * Grava a resposta de um convite (titular + acompanhantes) e emite os QRs.
 *
 * Usada pelo organizador (client autenticado, RLS) e pelo convidado
 * (service role, depois de a rota validar o guest_token). As checagens daqui
 * só dão uma mensagem clara antes; a garantia é do banco: `respond_invite`
 * grava tudo numa transação, e os triggers aplicam lotação, cota e
 * cancelamento (erros traduzidos por dbWriteError).
 *
 * Devolve uma resposta de erro, ou null se deu certo.
 */
export async function respondToInvite(
  supabase: SupabaseClient<Database>,
  context: string,
  event: InviteEvent,
  invite: Guest,
  response: "yes" | "no",
  party: InviteParty,
) {
  const companionNames = party.companions.map((c) => c.name);
  if (response === "yes") {
    if (event.status !== "active") {
      return apiError("EVENT_CANCELLED", "Este evento não está mais aceitando confirmações.", 409);
    }
    if (invite.cancelled_at) {
      return apiError("INVITE_CANCELLED", "Este convite foi cancelado pelo organizador.", 410);
    }
    const quota = effectiveCompanionQuota(invite.companions_allowed, event);
    if (quota !== null && companionNames.length > quota) {
      return apiError("COMPANION_LIMIT", companionLimitMessage(quota), 422);
    }

    // Quem já está confirmado neste convite não conta duas vezes.
    const [{ count: confirmedCount, error: countError }, { count: partyConfirmed, error: partyError }] =
      await Promise.all([
        supabase
          .from("guests")
          .select("id", { count: "exact", head: true })
          .eq("event_id", event.id)
          .eq("response", "yes"),
        supabase
          .from("guests")
          .select("id", { count: "exact", head: true })
          .eq("event_id", event.id)
          .eq("response", "yes")
          .or(`id.eq.${invite.id},main_guest_id.eq.${invite.id}`),
      ]);
    if (countError || partyError) {
      return internalError(context, countError ?? partyError);
    }

    let effectiveMaxPeople: number;
    try {
      effectiveMaxPeople = await getEffectiveMaxPeople(supabase, event.id, event.max_people);
    } catch (err) {
      return internalError(context, err);
    }

    const others = (confirmedCount ?? 0) - (partyConfirmed ?? 0);
    if (others + 1 + companionNames.length > effectiveMaxPeople) {
      return apiError(
        "LIMIT_REACHED",
        "Lotação máxima do evento atingida. Não há vagas suficientes para o grupo informado.",
        409,
      );
    }
  }

  // As idades dos acompanhantes vão alinhadas aos nomes; só são enviadas
  // se todas foram informadas (o convidado sempre informa todas quando o
  // evento pede; o organizador pode deixar em branco).
  const companionAges = party.companions.map((c) => c.age);
  const allAges = companionAges.every((age): age is number => age !== null);
  const { error } = await supabase.rpc("respond_invite", {
    p_guest_id: invite.id,
    p_response: response,
    p_companions: companionNames,
    ...(party.age !== null ? { p_age: party.age } : {}),
    ...(allAges && companionAges.length > 0 ? { p_companion_ages: companionAges } : {}),
    ...(party.dietary !== undefined ? { p_dietary: party.dietary } : {}),
  });
  if (error) {
    return dbWriteError(context, error);
  }

  if (event.anti_penetra && response === "yes") {
    await issuePartyCredentials(supabase, event.id, invite.id);
  }

  return null;
}

/**
 * Emite o QR de quem está confirmado no convite. A credencial é um bônus
 * sobre a confirmação já gravada: se falhar, a página da credencial emite
 * depois, sob demanda.
 */
export async function issuePartyCredentials(
  supabase: SupabaseClient<Database>,
  eventId: string,
  mainGuestId: string,
) {
  const { data: party } = await supabase
    .from("guests")
    .select("id")
    .eq("event_id", eventId)
    .eq("response", "yes")
    .or(`id.eq.${mainGuestId},main_guest_id.eq.${mainGuestId}`);

  await Promise.all(
    (party ?? []).map((person) =>
      ensureCredential(supabase, eventId, person.id).catch((err) => {
        console.error("Falha ao emitir credencial:", err instanceof Error ? err.message : err);
      }),
    ),
  );
}

/** Corpo validado (inviteResponseSchema) → grupo do convite. */
export function toParty(
  data: {
    response: "yes" | "no";
    age?: number | null;
    dietary?: string | null;
    companions: { name: string; age?: number | null }[];
  },
  /** O evento pede restrições alimentares; senão o campo é ignorado. */
  askDietary = false,
): InviteParty {
  if (data.response !== "yes") return { age: null, companions: [] };
  return {
    age: data.age ?? null,
    ...(askDietary && data.dietary !== undefined ? { dietary: data.dietary ?? "" } : {}),
    companions: data.companions.map((c) => ({ name: c.name, age: c.age ?? null })),
  };
}
