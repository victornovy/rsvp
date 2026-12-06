import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { getPeopleCap } from "@/lib/addons";

export type CheckoutState = "waiting" | "pending" | "approved" | "rejected";

const querySchema = z.object({ checkout: z.string().uuid() });

/**
 * Estado de um checkout, para a tela de volta do Mercado Pago. Nunca usa o
 * `status` que o Mercado Pago põe na URL de retorno: só o que o webhook já
 * gravou (pagamento confirmado na API deles) e se o add-on foi de fato
 * ativado. RLS de `payments`/`event_addons` limita ao dono do evento.
 *
 * - waiting:  nenhuma notificação ainda (ou aprovado e ativando)
 * - pending:  pagamento em análise (ex.: Pix ainda não pago)
 * - approved: add-on ativo
 * - rejected: todas as tentativas recusadas/estornadas
 */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const parsed = querySchema.safeParse({
    checkout: new URL(request.url).searchParams.get("checkout"),
  });
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Checkout inválido.", 400);
  }

  const { data: rows, error } = await supabase
    .from("payments")
    .select("id, addon, people_limit, status, provider_payment_id")
    .eq("event_id", params.id)
    .eq("checkout_id", parsed.data.checkout);

  if (error) {
    return internalError("/api/events/[id]/checkout-status", error);
  }
  const intent = rows?.[0];
  if (!rows || !intent) {
    return apiError("NOT_FOUND", "Pagamento não encontrado.", 404);
  }

  const attempts = rows.filter((row) => row.provider_payment_id !== null);
  let state: CheckoutState = "waiting";

  if (attempts.some((row) => row.status === "approved")) {
    const { count, error: addonError } = await supabase
      .from("event_addons")
      .select("id", { count: "exact", head: true })
      .in(
        "payment_id",
        attempts.filter((row) => row.status === "approved").map((row) => row.id),
      )
      .eq("status", "active");
    if (addonError) {
      return internalError("/api/events/[id]/checkout-status", addonError);
    }
    state = (count ?? 0) > 0 ? "approved" : "waiting";
  } else if (attempts.some((row) => row.status === "pending")) {
    state = "pending";
  } else if (attempts.length > 0) {
    state = "rejected";
  }

  let peopleCap: number;
  try {
    peopleCap = await getPeopleCap(supabase, params.id);
  } catch (err) {
    return internalError("/api/events/[id]/checkout-status", err);
  }

  return apiOk({
    state,
    addon: intent.addon,
    peopleLimit: intent.people_limit,
    peopleCap,
  });
}
