import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError } from "@/lib/api-response";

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

  // RLS (credentials_all_owner) só deixa isso afetar credenciais de eventos
  // do próprio usuário.
  const { data, error } = await supabase
    .from("credentials")
    .update({ status: "revoked" })
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return apiError("NOT_FOUND", "Credencial não encontrada.", 404);
    }
    // RS423: credencial já usada na portaria não pode ser revogada.
    return dbWriteError("/api/credentials/[id]/revoke", error);
  }

  return apiOk({ credential: data });
}
