import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError, hasDbErrorCode } from "@/lib/api-response";
import { funnelEventSchema } from "@/lib/validation";

/**
 * Registra uma etapa do funil de venda (oferta vista, clicada ou
 * dispensada). Só o client autenticado: o RLS de `funnel_events` garante
 * que o organizador grava em nome próprio e só em eventos dele, e o
 * `owner_id` vem do JWT (default da coluna), nunca do body.
 */
export async function POST(request: Request) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = funnelEventSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Registro inválido.", 400);
  }

  const { error } = await supabase.from("funnel_events").insert({
    event_id: parsed.data.event_id ?? null,
    addon: parsed.data.addon,
    step: parsed.data.step,
    placement: parsed.data.placement,
  });

  if (error) {
    if (hasDbErrorCode(error, "RS429")) {
      return apiError("RATE_LIMITED", "Muitos registros em pouco tempo.", 429);
    }
    // Evento de outro organizador (ou inexistente) cai no RLS → 42501.
    return dbWriteError("/api/funnel", error);
  }

  return apiOk({ ok: true }, { status: 201 });
}
