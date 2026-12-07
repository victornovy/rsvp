import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { GoogleLoginButton } from "@/components/GoogleLoginButton";
import { Logo } from "@/components/Logo";
import { BRAND_TAGLINE } from "@rsvp/brand";
import { safeRedirectPath } from "@/lib/safe-redirect";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { redirectTo?: string | string[] };
}) {
  // Validado aqui e de novo em /auth/callback (que não confia no que chega).
  const raw = searchParams.redirectTo;
  const redirectTo = safeRedirectPath(Array.isArray(raw) ? raw[0] : raw);

  const user = await getCurrentUser();
  if (user) {
    redirect(redirectTo);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-plum px-4 py-16">
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-plum-soft opacity-60 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-guava opacity-20 blur-3xl"
        aria-hidden
      />

      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          <div className="flex justify-center text-3xl">
            <Logo inverted />
          </div>
          <p className="mt-2 text-sm text-white/70">{BRAND_TAGLINE}</p>
        </div>

        <div className="rounded-card bg-card px-8 pb-8 pt-10 text-center shadow-card">
          <h1 className="font-display text-xl text-ink">Entrar</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Crie eventos e acompanhe as confirmações em um só lugar.
          </p>
          <div className="mt-6">
            <GoogleLoginButton redirectTo={redirectTo} />
          </div>
        </div>
      </div>
    </main>
  );
}
