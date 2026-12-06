import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk } from "@/lib/api-response";
import { inviteResponseSchema } from "@/lib/validation";
import { loadOwnedInvite, validationError } from "@/lib/invite-routes";
import { respondToInvite } from "@/lib/invites";

/**
 * O organizador confirma ou recusa no lugar do convidado (ex.: quem não
 * tem WhatsApp). Mesmas regras da resposta pelo link: lotação, cota e
 * cancelamento; o banco registra `responded_by = 'organizer'`.
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string; guestId: string } },
) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteResponseSchema.safeParse(body);
  if (!parsed.success) {
    return validationError(parsed.error.issues);
  }

  const context = "/api/events/[id]/invites/[guestId]/response";
  const loaded = await loadOwnedInvite(supabase, context, params.id, params.guestId);
  if (!loaded.ok) return loaded.response;

  const failure = await respondToInvite(
    supabase,
    context,
    loaded.event,
    loaded.invite,
    parsed.data.response,
    parsed.data.response === "yes" ? parsed.data.companions.map((c) => c.name) : [],
  );
  if (failure) return failure;

  return apiOk({ ok: true });
}
