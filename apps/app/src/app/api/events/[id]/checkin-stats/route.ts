import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, internalError } from "@/lib/api-response";

export async function GET(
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

  const [{ count: confirmed, error: confirmedError }, { count: checkedIn, error: checkedInError }] =
    await Promise.all([
      supabase
        .from("guests")
        .select("id", { count: "exact", head: true })
        .eq("event_id", params.id)
        .eq("response", "yes"),
      supabase
        .from("credentials")
        .select("id", { count: "exact", head: true })
        .eq("event_id", params.id)
        .eq("status", "used"),
    ]);

  if (confirmedError) {
    return internalError("/api/events/[id]/checkin-stats", confirmedError);
  }
  if (checkedInError) {
    return internalError("/api/events/[id]/checkin-stats", checkedInError);
  }

  return apiOk({ confirmed: confirmed ?? 0, checkedIn: checkedIn ?? 0 });
}
