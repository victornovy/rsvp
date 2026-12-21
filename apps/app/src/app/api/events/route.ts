import { generateToken } from "@rsvp/db";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError, planLimitError } from "@/lib/api-response";
import { eventCreateSchema } from "@/lib/validation";
import { FREE_PEOPLE_LIMIT } from "@/lib/pricing";
import { decodificarEstado, estadoParaSnapshot } from "@rsvp/calc";

export async function POST(request: Request) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = eventCreateSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues.map((issue) => issue.message).join("; "),
      400,
    );
  }

  // Evento novo ainda não tem add-on: o teto é o do plano grátis. O trigger
  // events_enforce_plan_limits repete esta regra no banco.
  if (parsed.data.max_people > FREE_PEOPLE_LIMIT) {
    return planLimitError(FREE_PEOPLE_LIMIT);
  }

  // Veio de uma calculadora do site: grava o cálculo saneado e a origem. A
  // origem sai do tipo decodificado, nunca de um texto livre do client.
  const calc = decodificarEstado(parsed.data.calc);

  const { data, error } = await supabase
    .from("events")
    .insert({
      owner_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      event_date: parsed.data.event_date,
      location: parsed.data.location ?? null,
      image_url: parsed.data.image_url ?? null,
      max_people: parsed.data.max_people,
      anti_penetra: parsed.data.anti_penetra,
      invite_mode: parsed.data.invite_mode,
      default_companions: parsed.data.default_companions,
      allow_manual_checkin: parsed.data.allow_manual_checkin,
      ask_age: parsed.data.ask_age,
      child_age_limit: parsed.data.child_age_limit ?? null,
      // Só quando vierem (o formulário manda só o que difere do padrão),
      // compatível com o banco antes da migração 20261221003000.
      ...(parsed.data.theme !== undefined ? { theme: parsed.data.theme } : {}),
      ...(parsed.data.ask_dietary !== undefined ? { ask_dietary: parsed.data.ask_dietary } : {}),
      public_token: generateToken(),
      // Só manda as colunas quando há cálculo (compatível com o banco antes da migração).
      ...(calc ? { calc_snapshot: estadoParaSnapshot(calc), calc_origem: `calc-${calc.tipo}` } : {}),
    })
    .select()
    .single();

  if (error) {
    return dbWriteError("/api/events", error);
  }

  return apiOk({ event: data }, { status: 201 });
}
