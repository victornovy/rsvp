"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { GoogleIcon } from "@/components/icons";
import { DEFAULT_REDIRECT_PATH, safeRedirectPath } from "@/lib/safe-redirect";

export function GoogleLoginButton({ redirectTo }: { redirectTo?: string }) {
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const callback = new URL("/auth/callback", window.location.origin);
    const next = safeRedirectPath(redirectTo);
    if (next !== DEFAULT_REDIRECT_PATH) {
      callback.searchParams.set("redirectTo", next);
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callback.toString(),
      },
    });
  }

  return (
    <button
      type="button"
      onClick={handleLogin}
      disabled={loading}
      className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-line bg-white px-5 py-3 text-sm font-semibold text-ink shadow-sm transition hover:border-ink/30 hover:shadow-card disabled:opacity-60"
    >
      <GoogleIcon />
      {loading ? "Redirecionando…" : "Continuar com Google"}
    </button>
  );
}
