import { createClient } from "@supabase/supabase-js";
import { getSupabaseUrl } from "./env";
import type { Database } from "./types.generated";
import { noStoreFetch } from "./no-store-fetch";

/**
 * Service-role client (secret key, `sb_secret_...`). Bypasses RLS entirely.
 *
 * SERVER-ONLY: never import this module from client components or expose
 * SUPABASE_SECRET_KEY to the browser. Reserved for the public RSVP
 * flow (anonymous guests confirming attendance via public_token/guest_token),
 * where application code — not RLS — enforces which rows may be touched.
 */
export function createSupabaseServiceClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "Variável de ambiente SUPABASE_SECRET_KEY não configurada. " +
        "Veja a seção \"Variáveis de ambiente\" do README.",
    );
  }
  return createClient<Database>(
    getSupabaseUrl(),
    secretKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: { fetch: noStoreFetch },
    },
  );
}
