import type { SupabaseClient } from "@supabase/supabase-js";
import { generateToken, type Database, type Credential } from "@rsvp/db";

/**
 * Returns the guest's current non-revoked credential, creating one if
 * missing. Used both eagerly (right after RSVP confirm, when the event
 * already has anti_penetra on) and lazily (from the credential page, for
 * guests who confirmed before anti_penetra was turned on for the event).
 */
export async function ensureCredential(
  supabase: SupabaseClient<Database>,
  eventId: string,
  guestId: string,
): Promise<Credential> {
  const existing = await findValidCredential(supabase, guestId);
  if (existing) return existing;

  const { data: created, error } = await supabase
    .from("credentials")
    .insert({ event_id: eventId, guest_id: guestId, qr_token: generateToken() })
    .select()
    .single();

  if (error) {
    // Outra requisição criou a credencial entre a busca e o insert: o índice
    // credentials_one_valid_per_guest só deixa uma válida por pessoa.
    if (error.code === "23505") {
      const winner = await findValidCredential(supabase, guestId);
      if (winner) return winner;
    }
    throw error;
  }
  return created;
}

async function findValidCredential(
  supabase: SupabaseClient<Database>,
  guestId: string,
): Promise<Credential | null> {
  const { data, error } = await supabase
    .from("credentials")
    .select("*")
    .eq("guest_id", guestId)
    .neq("status", "revoked")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Emite a credencial de quem está confirmado e ainda não tem uma válida
 * (ativa ou usada). Necessário quando o anti-penetra é ligado depois das
 * primeiras confirmações: sem isto, essas pessoas só ganhariam QR ao abrir
 * a credencial — e a busca por nome da portaria não as encontraria.
 * Convites cancelados ficam de fora (o banco também recusa, RS412).
 */
export async function backfillCredentials(
  supabase: SupabaseClient<Database>,
  eventId: string,
): Promise<void> {
  const [{ data: confirmed, error: guestsError }, { data: creds, error: credsError }] = await Promise.all([
    supabase
      .from("guests")
      .select("id, main_guest_id, cancelled_at")
      .eq("event_id", eventId)
      .eq("response", "yes"),
    supabase
      .from("credentials")
      .select("guest_id")
      .eq("event_id", eventId)
      .in("status", ["active", "used"]),
  ]);
  if (guestsError) throw guestsError;
  if (credsError) throw credsError;

  const covered = new Set((creds ?? []).map((c) => c.guest_id));
  const missing = (confirmed ?? []).filter((g) => !covered.has(g.id) && !g.cancelled_at);
  if (missing.length === 0) return;

  const { error } = await supabase.from("credentials").insert(
    missing.map((g) => ({ event_id: eventId, guest_id: g.id, qr_token: generateToken() })),
  );
  if (error) throw error;
}
