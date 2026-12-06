import { generateToken } from "@rsvp/db";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, dbWriteError, planLimitError } from "@/lib/api-response";
import { eventCreateSchema } from "@/lib/validation";
import { FREE_PEOPLE_LIMIT } from "@/lib/pricing";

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
      public_token: generateToken(),
    })
    .select()
    .single();

  if (error) {
    return dbWriteError("/api/events", error);
  }

  return apiOk({ event: data }, { status: 201 });
}
