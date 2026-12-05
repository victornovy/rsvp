import { createSupabaseServiceClient } from "@rsvp/db";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { getEffectiveMaxPeople } from "@/lib/addons";

export async function GET(
  _request: Request,
  { params }: { params: { public_token: string } },
) {
  const supabase = createSupabaseServiceClient();

  const { data: event, error } = await supabase
    .from("events")
    .select(
      "id, title, description, event_date, location, image_url, max_people, status",
    )
    .eq("public_token", params.public_token)
    .maybeSingle();

  if (error) {
    return internalError("/api/rsvp/[public_token]", error);
  }

  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }

  const { count: confirmedCount } = await supabase
    .from("guests")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .eq("response", "yes");

  let effectiveMaxPeople: number;
  try {
    effectiveMaxPeople = await getEffectiveMaxPeople(supabase, event.id, event.max_people);
  } catch (err) {
    return internalError("/api/rsvp/[public_token]", err);
  }

  return apiOk({
    event: { ...event, max_people: effectiveMaxPeople },
    confirmed_count: confirmedCount ?? 0,
    spots_remaining: Math.max(effectiveMaxPeople - (confirmedCount ?? 0), 0),
  });
}
