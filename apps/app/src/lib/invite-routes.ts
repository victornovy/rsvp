import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Guest } from "@rsvp/db";
import { apiError, internalError } from "@/lib/api-response";

type Loaded =
  | {
      ok: true;
      event: { id: string; status: string; max_people: number; anti_penetra: boolean; invite_mode: string; default_companions: number };
      invite: Guest;
    }
  | { ok: false; response: Response };

/**
 * Carrega evento e convite (titular) para as rotas do organizador. Usa o
 * client autenticado: o RLS garante que os dois são do organizador logado —
 * de outro organizador, aparecem como "não encontrado".
 */
export async function loadOwnedInvite(
  supabase: SupabaseClient<Database>,
  context: string,
  eventId: string,
  guestId: string,
): Promise<Loaded> {
  const [{ data: event, error: eventError }, { data: invite, error: inviteError }] = await Promise.all([
    supabase
      .from("events")
      .select("id, status, max_people, anti_penetra, invite_mode, default_companions")
      .eq("id", eventId)
      .maybeSingle(),
    supabase
      .from("guests")
      .select("*")
      .eq("id", guestId)
      .eq("event_id", eventId)
      .is("main_guest_id", null)
      .maybeSingle(),
  ]);

  if (eventError || inviteError) {
    return { ok: false, response: internalError(context, eventError ?? inviteError) };
  }
  if (!event || !invite) {
    return { ok: false, response: apiError("NOT_FOUND", "Convite não encontrado.", 404) };
  }
  return { ok: true, event, invite };
}

export function validationError(issues: { message: string }[]) {
  return apiError("VALIDATION_ERROR", issues.map((issue) => issue.message).join("; "), 400);
}
