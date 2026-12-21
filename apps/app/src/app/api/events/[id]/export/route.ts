import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, internalError } from "@/lib/api-response";
import { fetchGuestRows } from "@/lib/guest-rows";
import { toCsv, slugify } from "@/lib/csv";
import { ageGroupLabel } from "@/lib/ages";
import { GUEST_RESPONSE_LABEL, CREDENTIAL_STATUS_LABEL } from "@/components/ui/StatusBadge";
import { formatInEventTimeZone } from "@/lib/dates";

const COLUMNS = [
  "nome",
  "tipo",
  "titular_de",
  "contato",
  "resposta",
  "credencial_status",
  "presente",
  "checkin_em",
  "entrada",
  "idade",
  "faixa",
  "restricao_alimentar",
] as const;

function formatDateTime(iso: string | null) {
  if (!iso) return "";
  return formatInEventTimeZone(iso, { dateStyle: "short", timeStyle: "short" });
}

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

  // RLS garante que só o dono do evento lê os dados a seguir.
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, title, child_age_limit")
    .eq("id", params.id)
    .maybeSingle();

  if (eventError) {
    return internalError("/api/events/[id]/export", eventError);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }

  let guests;
  try {
    guests = await fetchGuestRows(supabase, event.id);
  } catch (err) {
    return internalError("/api/events/[id]/export", err);
  }

  const rows = guests.map((guest) => ({
    nome: guest.name,
    tipo: guest.main_guest_id ? "acompanhante" : "titular",
    titular_de: guest.main_guest_id ? (guest.main_guest_name ?? "") : "",
    contato: guest.contact ?? "",
    resposta: GUEST_RESPONSE_LABEL[guest.response] ?? guest.response,
    credencial_status: guest.credential
      ? (CREDENTIAL_STATUS_LABEL[guest.credential.status] ?? guest.credential.status)
      : "",
    presente: guest.credential?.status === "used" ? "sim" : "nao",
    checkin_em: formatDateTime(guest.credential?.checked_in_at ?? null),
    entrada:
      guest.credential?.status === "used"
        ? guest.credential.checkin_method === "manual"
          ? "manual"
          : "qr"
        : "",
    idade: guest.age === null ? "" : String(guest.age),
    faixa: ageGroupLabel(guest.age, event.child_age_limit),
    // Do grupo: fica no titular (vale para ele e os acompanhantes).
    restricao_alimentar: guest.dietary_restrictions ?? "",
  }));

  // BOM no início ajuda o Excel a reconhecer UTF-8 e não corromper acentos.
  const csv = "﻿" + toCsv(rows, [...COLUMNS]);
  const filename = `convidados-${slugify(event.title)}.csv`;

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
