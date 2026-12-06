import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError } from "@/lib/api-response";
import { inviteCancelSchema } from "@/lib/validation";
import { loadOwnedInvite, validationError } from "@/lib/invite-routes";

/**
 * Cancela (ou reabre) um convite. Cancelar desconfirma o titular e os
 * acompanhantes e revoga os QRs ativos — feito pelo banco (triggers
 * guests_enforce_invite e guests_after_change). Reabrir deixa o convite
 * desconfirmado: o convidado (ou o organizador) confirma de novo.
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
  const parsed = inviteCancelSchema.safeParse(body);
  if (!parsed.success) {
    return validationError(parsed.error.issues);
  }

  const context = "/api/events/[id]/invites/[guestId]/cancel";
  const loaded = await loadOwnedInvite(supabase, context, params.id, params.guestId);
  if (!loaded.ok) return loaded.response;

  const { data, error } = await supabase
    .from("guests")
    .update({ cancelled_at: parsed.data.cancelled ? new Date().toISOString() : null })
    .eq("id", loaded.invite.id)
    .select()
    .single();

  if (error) {
    return dbWriteError(context, error);
  }
  return apiOk({ invite: data });
}
