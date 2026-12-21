import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSupabaseServiceClient } from "@rsvp/db";
import { InviteResponseForm } from "@/components/InviteResponseForm";
import { InvitePage } from "@/components/invite/InvitePage";
import { hasActiveAddon } from "@/lib/addons";
import { effectiveCompanionQuota } from "@/lib/companion-quota";

// Link pessoal de um convidado — nunca deve ser indexado (defesa em
// profundidade sobre o noindex global).
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Página do convite pessoal (modo lista). Fluxo público com service role:
 * a posse é o guest_token do titular; só mostra o próprio convite.
 */
export default async function PersonalInvitePage({ params }: { params: { guestToken: string } }) {
  const supabase = createSupabaseServiceClient();

  const { data: invite } = await supabase
    .from("guests")
    // "*": `dietary_restrictions` pode ainda não existir no banco (ver /e).
    .select("*")
    .eq("guest_token", params.guestToken)
    .is("main_guest_id", null)
    .maybeSingle();
  if (!invite) notFound();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", invite.event_id)
    .maybeSingle();
  if (!event || event.invite_mode !== "list") notFound();

  const [{ data: companions }, adsRemoved] = await Promise.all([
    supabase
      .from("guests")
      .select("name, age")
      .eq("main_guest_id", invite.id)
      .eq("response", "yes")
      .order("created_at", { ascending: true }),
    hasActiveAddon(supabase, event.id, "remove_ads"),
  ]);

  return (
    <InvitePage event={event} eyebrow={`${invite.name}, você foi convidado(a) para`} adsRemoved={adsRemoved}>
      {event.status === "cancelled" ? (
        <div className="rounded-card border border-clay/30 bg-clay-light px-5 py-4 text-sm text-clay">
          Este evento foi cancelado pelo organizador.
        </div>
      ) : invite.cancelled_at ? (
        <div className="rounded-card border border-clay/30 bg-clay-light px-5 py-4 text-sm text-clay">
          Este convite foi cancelado pelo organizador. Se achar que é um engano, fale com quem te
          convidou.
        </div>
      ) : (
        <InviteResponseForm
          guestToken={invite.guest_token}
          guestName={invite.name}
          response={invite.response as "pending" | "yes" | "no"}
          companionsAllowed={effectiveCompanionQuota(invite.companions_allowed, event) ?? 0}
          initialCompanions={companions ?? []}
          askAge={event.ask_age}
          initialAge={invite.age}
          askDietary={event.ask_dietary ?? false}
          initialDietary={invite.dietary_restrictions ?? null}
          credentialUrl={
            event.anti_penetra ? `/e/${event.public_token}/credencial/${invite.guest_token}` : null
          }
        />
      )}
    </InvitePage>
  );
}
