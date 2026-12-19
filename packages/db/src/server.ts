import { createServerClient } from "@supabase/ssr";
import { getSupabasePublishableKey, getSupabaseUrl } from "./env";
import type { Database } from "./types.generated";
import { noStoreFetch } from "./no-store-fetch";

export interface CookieToSet {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

export interface CookieAdapter {
  getAll(): { name: string; value: string }[];
  setAll(cookies: CookieToSet[]): void;
}

/**
 * Server-side client bound to the caller's session cookies.
 * Subject to RLS — use this for any request performed on behalf of a logged-in user.
 */
export function createSupabaseServerClient(cookieAdapter: CookieAdapter) {
  return createServerClient<Database>(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll: () => cookieAdapter.getAll(),
        setAll: (cookies: CookieToSet[]) => cookieAdapter.setAll(cookies),
      },
      global: { fetch: noStoreFetch },
    },
  );
}
