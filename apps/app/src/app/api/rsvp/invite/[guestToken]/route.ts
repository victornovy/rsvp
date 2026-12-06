import { createSupabaseServiceClient } from "@rsvp/db";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { inviteResponseSchema } from "@/lib/validation";
import { validationError } from "@/lib/invite-routes";
import { respondToInvite } from "@/lib/invites";

/**
 * Resposta do convidado pelo link pessoal (modo lista).
 *
 * Fluxo público: usa o service-role client, então a posse é o guest_token —
 * só o titular de um convite de evento em modo lista responde aqui, e só o
 * próprio convite. Cota, lotação e cancelamento são garantidos no banco.
 */
export async function POST(request: Request, { params }: { params: { guestToken: string } }) {
  const context = "/api/rsvp/invite/[guestToken]";
  const body = await request.json().catch(() => null);
  const parsed = inviteResponseSchema.safeParse(body);
  if (!parsed.success) {
    return validationError(parsed.error.issues);
  }

  const supabase = createSupabaseServiceClient();

  const { data: invite, error: inviteError } = await supabase
    .from("guests")
    .select("*")
    .eq("guest_token", params.guestToken)
    .is("main_guest_id", null)
    .maybeSingle();
  if (inviteError) {
    return internalError(context, inviteError);
  }
  if (!invite) {
    return apiError("NOT_FOUND", "Convite não encontrado.", 404);
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, status, max_people, anti_penetra, invite_mode")
    .eq("id", invite.event_id)
    .maybeSingle();
  if (eventError) {
    return internalError(context, eventError);
  }
  if (!event || event.invite_mode !== "list") {
    return apiError("NOT_FOUND", "Convite não encontrado.", 404);
  }

  const failure = await respondToInvite(
    supabase,
    context,
    event,
    invite,
    parsed.data.response,
    parsed.data.response === "yes" ? parsed.data.companions.map((c) => c.name) : [],
  );
  if (failure) return failure;

  return apiOk({ ok: true });
}
