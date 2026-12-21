import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSupabaseServiceClient } from "@rsvp/db";
import { RsvpForm } from "@/components/RsvpForm";
import { InvitePage } from "@/components/invite/InvitePage";
import { getEffectiveMaxPeople, hasActiveAddon } from "@/lib/addons";

// Página pública, mas com token de acesso — nunca deve ser indexada, mesmo
// já havendo noindex global no layout raiz (defesa em profundidade).
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function PublicEventPage({
  params,
}: {
  params: { public_token: string };
}) {
  const supabase = createSupabaseServiceClient();

  const { data: event } = await supabase
    .from("events")
    // "*": as colunas de tema e restrição alimentar podem ainda não existir
    // no banco quando este código for publicado (front e banco sobem em
    // paralelo); com "*" elas só vêm ausentes, em vez de derrubar a página.
    .select("*")
    .eq("public_token", params.public_token)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  const { count: confirmedCount } = await supabase
    .from("guests")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .eq("response", "yes");

  const effectiveMaxPeople = await getEffectiveMaxPeople(supabase, event.id, event.max_people);
  const spotsRemaining = Math.max(effectiveMaxPeople - (confirmedCount ?? 0), 0);
  const adsRemoved = await hasActiveAddon(supabase, event.id, "remove_ads");

  return (
    <InvitePage event={event} eyebrow="Você foi convidado(a) para" adsRemoved={adsRemoved}>
      {event.status === "cancelled" ? (
        <div className="rounded-card border border-clay/30 bg-clay-light px-5 py-4 text-sm text-clay">
          Este evento foi cancelado pelo organizador. Confirmações não estão mais sendo aceitas.
        </div>
      ) : event.invite_mode === "list" ? (
        <div className="rounded-card border border-line bg-card px-5 py-4 text-sm text-ink-muted">
          Este evento é só para convidados. Para confirmar presença, use o link pessoal que você
          recebeu do organizador.
        </div>
      ) : (
        <RsvpForm
          publicToken={params.public_token}
          spotsRemaining={spotsRemaining}
          antiPenetra={event.anti_penetra}
          askAge={event.ask_age}
          askDietary={event.ask_dietary ?? false}
        />
      )}
    </InvitePage>
  );
}
