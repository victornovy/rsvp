import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSupabaseServiceClient } from "@rsvp/db";
import { BRAND_NAME } from "@rsvp/brand";
import { InviteResponseForm } from "@/components/InviteResponseForm";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CalendarIcon, PinIcon } from "@/components/icons";
import { AdSlot } from "@/components/AdSlot";
import { hasActiveAddon } from "@/lib/addons";
import { effectiveCompanionQuota } from "@/lib/companion-quota";
import { formatInEventTimeZone } from "@/lib/dates";

// Link pessoal de um convidado — nunca deve ser indexado (defesa em
// profundidade sobre o noindex global).
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

function formatDate(iso: string) {
  return formatInEventTimeZone(iso, { dateStyle: "full", timeStyle: "short" });
}

/**
 * Página do convite pessoal (modo lista). Fluxo público com service role:
 * a posse é o guest_token do titular; só mostra o próprio convite.
 */
export default async function InvitePage({ params }: { params: { guestToken: string } }) {
  const supabase = createSupabaseServiceClient();

  const { data: invite } = await supabase
    .from("guests")
    .select("id, event_id, name, response, cancelled_at, companions_allowed, guest_token, age")
    .eq("guest_token", params.guestToken)
    .is("main_guest_id", null)
    .maybeSingle();
  if (!invite) notFound();

  const { data: event } = await supabase
    .from("events")
    .select("id, title, description, event_date, location, image_url, status, anti_penetra, invite_mode, default_companions, public_token, ask_age")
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
  const marketingUrl = process.env.NEXT_PUBLIC_MARKETING_URL ?? "#";

  return (
    <main className="min-h-screen bg-paper">
      <div className="relative h-56 w-full sm:h-72">
        {event.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.image_url} alt={event.title} className="h-full w-full object-cover" />
        ) : (
          <div
            className="h-full w-full bg-plum"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.10) 1.5px, transparent 1.5px)",
              backgroundSize: "18px 18px",
            }}
          />
        )}
      </div>

      <div className="relative -mt-8 rounded-t-[28px] bg-paper px-5 pb-16 pt-7 sm:px-8">
        <div className="mx-auto max-w-lg">
          <p className="font-mono text-[11px] uppercase tracking-widest text-guava">
            {invite.name}, você foi convidado(a) para
          </p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="font-display text-3xl leading-tight text-ink">{event.title}</h1>
            {event.status === "cancelled" && (
              <StatusBadge label="Cancelado" tone="clay" className="mt-2 shrink-0" />
            )}
          </div>

          <div className="mt-3 space-y-1.5 text-sm text-ink-muted">
            <div className="flex items-center gap-2">
              <CalendarIcon width={16} height={16} className="shrink-0 text-ink-faint" />
              {formatDate(event.event_date)}
            </div>
            {event.location && (
              <div className="flex items-center gap-2">
                <PinIcon width={16} height={16} className="shrink-0 text-ink-faint" />
                {event.location}
              </div>
            )}
          </div>

          {event.description && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">
              {event.description}
            </p>
          )}

          <div className="mt-8">
            {event.status === "cancelled" ? (
              <div className="rounded-card border border-clay/30 bg-clay-light px-5 py-4 text-sm text-clay">
                Este evento foi cancelado pelo organizador.
              </div>
            ) : invite.cancelled_at ? (
              <div className="rounded-card border border-clay/30 bg-clay-light px-5 py-4 text-sm text-clay">
                Este convite foi cancelado pelo organizador. Se achar que é um engano, fale com
                quem te convidou.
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
                credentialUrl={
                  event.anti_penetra
                    ? `/e/${event.public_token}/credencial/${invite.guest_token}`
                    : null
                }
              />
            )}
          </div>

          <AdSlot hideAds={adsRemoved} />

          <p className="mt-10 text-center text-xs text-ink-faint">
            Convite criado com{" "}
            <a href={marketingUrl} className="font-medium text-ink-muted hover:text-guava">
              {BRAND_NAME}
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
