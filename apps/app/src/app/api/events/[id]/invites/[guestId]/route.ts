import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError } from "@/lib/api-response";
import { inviteUpdateSchema } from "@/lib/validation";
import { loadOwnedInvite, validationError } from "@/lib/invite-routes";

/** Edita nome, telefone ou cota de acompanhantes de um convite. */
export async function PATCH(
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
  const parsed = inviteUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return validationError(parsed.error.issues);
  }

  const context = "/api/events/[id]/invites/[guestId]";
  const loaded = await loadOwnedInvite(supabase, context, params.id, params.guestId);
  if (!loaded.ok) return loaded.response;

  // Diminuir a cota não remove ninguém: só impede novos acompanhantes.
  const { data, error } = await supabase
    .from("guests")
    .update(parsed.data)
    .eq("id", loaded.invite.id)
    .select()
    .single();

  if (error) {
    return dbWriteError(context, error);
  }
  return apiOk({ invite: data });
}
