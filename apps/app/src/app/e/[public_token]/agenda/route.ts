import { createSupabaseServiceClient } from "@rsvp/db";
import { apiError, internalError } from "@/lib/api-response";
import { buildIcs } from "@/lib/calendar";
import { slugify } from "@/lib/csv";

// Sempre lê o evento na hora (título, data e local podem ter mudado).
export const dynamic = "force-dynamic";

/**
 * Arquivo .ics do convite ("Adicionar à agenda" para Apple, Outlook etc.).
 *
 * Público com service role, como a página /e/:public_token: a posse é o
 * public_token, e só sai o que a página do convite já mostra (título, data,
 * local e descrição) — nada de convidados.
 */
export async function GET(_request: Request, { params }: { params: { public_token: string } }) {
  const supabase = createSupabaseServiceClient();
  const { data: event, error } = await supabase
    .from("events")
    .select("id, title, description, event_date, location, status")
    .eq("public_token", params.public_token)
    .maybeSingle();

  if (error) {
    return internalError("/e/[public_token]/agenda", error);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const ics = buildIcs({
    id: event.id,
    title: event.title,
    startIso: event.event_date,
    location: event.location,
    description: event.description,
    url: `${appUrl}/e/${params.public_token}`,
    cancelled: event.status === "cancelled",
  });

  return new Response(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slugify(event.title)}.ics"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
