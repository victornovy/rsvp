import { createSupabaseServiceClient } from "@rsvp/db";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { manualCheckinSchema } from "@/lib/validation";

/**
 * Entrada manual na portaria (sem QR). A função `checkin_manual` valida o
 * link, a opção do evento e o convidado, e consome a mesma credencial do QR
 * de forma atômica — cada pessoa entra uma vez só, por QR ou por nome.
 */
export async function POST(request: Request, { params }: { params: { linkToken: string } }) {
  const body = await request.json().catch(() => null);
  const parsed = manualCheckinSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "), 400);
  }

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.rpc("checkin_manual", {
    p_guest_id: parsed.data.guest_id,
    p_link_token: params.linkToken,
  });
  if (error) {
    return internalError("/api/validate/[linkToken]/checkin-manual", error);
  }

  return apiOk(data);
}
