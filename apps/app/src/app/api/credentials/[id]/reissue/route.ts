import { generateToken } from "@rsvp/db";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { CREDENTIAL_USED_MESSAGE, apiError, apiOk, dbWriteError, internalError } from "@/lib/api-response";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  // RLS escopa a leitura à credencial de um evento do próprio usuário.
  const { data: old, error: oldError } = await supabase
    .from("credentials")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (oldError) {
    return internalError("/api/credentials/[id]/reissue", oldError);
  }
  if (!old) {
    return apiError("NOT_FOUND", "Credencial não encontrada.", 404);
  }
  // Quem já entrou não ganha QR novo: seria uma segunda entrada. O banco
  // também recusa (RS423); isto só dá a mensagem antes de tentar.
  if (old.status === "used") {
    return apiError("CREDENTIAL_USED", CREDENTIAL_USED_MESSAGE, 409);
  }

  const { error: revokeError } = await supabase
    .from("credentials")
    .update({ status: "revoked" })
    .eq("id", old.id);

  if (revokeError) {
    return dbWriteError("/api/credentials/[id]/reissue", revokeError);
  }

  const { data: created, error: createError } = await supabase
    .from("credentials")
    .insert({
      event_id: old.event_id,
      guest_id: old.guest_id,
      qr_token: generateToken(),
    })
    .select()
    .single();

  if (createError) {
    // RS412 (NOT_CONFIRMED): quem não está confirmado não recebe QR novo —
    // a credencial antiga fica revogada.
    return dbWriteError("/api/credentials/[id]/reissue", createError);
  }

  return apiOk({ credential: created }, { status: 201 });
}
