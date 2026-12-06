import { generateToken } from "@rsvp/db";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError, internalError } from "@/lib/api-response";
import { inviteCreateSchema } from "@/lib/validation";
import { validationError } from "@/lib/invite-routes";

/** Cadastra convites (um ou uma lista colada) num evento em modo lista. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteCreateSchema.safeParse(body);
  if (!parsed.success) {
    return validationError(parsed.error.issues);
  }

  // RLS: evento de outro organizador aparece como inexistente.
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, status, invite_mode")
    .eq("id", params.id)
    .maybeSingle();
  if (eventError) {
    return internalError("/api/events/[id]/invites", eventError);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }
  if (event.status !== "active") {
    return apiError("EVENT_CANCELLED", "Este evento não está ativo.", 409);
  }
  if (event.invite_mode !== "list") {
    return apiError(
      "VALIDATION_ERROR",
      "Este evento usa link aberto. Mude para lista de convidados em Editar.",
      400,
    );
  }

  // Convite nasce pendente; sem cota informada, o banco usa a padrão do
  // evento (trigger guests_enforce_invite). Um insert só: entra tudo ou nada.
  const { data, error } = await supabase
    .from("guests")
    .insert(
      parsed.data.invites.map((invite) => ({
        id: crypto.randomUUID(),
        event_id: event.id,
        name: invite.name,
        contact: invite.contact ?? null,
        guest_token: generateToken(),
        ...(invite.companions_allowed !== undefined
          ? { companions_allowed: invite.companions_allowed }
          : {}),
      })),
    )
    .select();

  if (error) {
    return dbWriteError("/api/events/[id]/invites", error);
  }

  return apiOk({ invites: data }, { status: 201 });
}
