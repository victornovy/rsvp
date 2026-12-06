import { generateToken } from "@rsvp/db";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError, internalError } from "@/lib/api-response";
import { loadOwnedInvite } from "@/lib/invite-routes";

/**
 * Gera um link pessoal novo (o antigo para de funcionar) — para quando o
 * link foi parar com outra pessoa. Quem tinha o link antigo pode ter aberto
 * a credencial, então os QRs ativos do convite também são revogados; a
 * página da credencial emite QRs novos para quem continua confirmado.
 */
export async function POST(
  _request: Request,
  { params }: { params: { id: string; guestId: string } },
) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const context = "/api/events/[id]/invites/[guestId]/new-link";
  const loaded = await loadOwnedInvite(supabase, context, params.id, params.guestId);
  if (!loaded.ok) return loaded.response;

  const { data: party, error: partyError } = await supabase
    .from("guests")
    .select("id")
    .eq("event_id", loaded.event.id)
    .or(`id.eq.${loaded.invite.id},main_guest_id.eq.${loaded.invite.id}`);
  if (partyError) {
    return internalError(context, partyError);
  }

  // Revoga antes de trocar o link: se a troca falhar, o pior caso é o
  // convidado abrir a credencial e receber QRs novos pelo link atual.
  const { error: revokeError } = await supabase
    .from("credentials")
    .update({ status: "revoked" })
    .in("guest_id", (party ?? []).map((p) => p.id))
    .eq("status", "active");
  if (revokeError) {
    return internalError(context, revokeError);
  }

  const { data, error } = await supabase
    .from("guests")
    .update({ guest_token: generateToken() })
    .eq("id", loaded.invite.id)
    .select()
    .single();

  if (error) {
    return dbWriteError(context, error);
  }
  return apiOk({ invite: data });
}
