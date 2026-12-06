import { createSupabaseServiceClient } from "@rsvp/db";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { checkinSearchSchema } from "@/lib/validation";

/**
 * Busca por nome na portaria (entrada manual). Autorizada só pelo token do
 * link de validador; quem valida o link, a opção `allow_manual_checkin` e os
 * limites (3 letras, 5 resultados, só quem tem credencial) é a função
 * `checkin_search` no banco — esta rota não lê tabelas.
 */
export async function GET(request: Request, { params }: { params: { linkToken: string } }) {
  const parsed = checkinSearchSchema.safeParse({
    q: new URL(request.url).searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "), 400);
  }

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.rpc("checkin_search", {
    p_link_token: params.linkToken,
    p_query: parsed.data.q,
  });
  if (error) {
    return internalError("/api/validate/[linkToken]/search", error);
  }

  return apiOk(data);
}
