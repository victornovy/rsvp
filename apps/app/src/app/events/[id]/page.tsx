import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { GuestList } from "@/components/GuestList";
import { CancelEventButton } from "@/components/CancelEventButton";
import { ShareLinkCard } from "@/components/ShareLinkCard";
import { Button } from "@/components/ui/Button";
import { TicketDivider } from "@/components/ui/TicketCard";
import { StatusBadge, eventStatusTone } from "@/components/ui/StatusBadge";
import { CalendarIcon, PinIcon } from "@/components/icons";
import { ValidatorLinkPanel, type ValidatorLink } from "@/components/ValidatorLinkPanel";
import { LiveCheckinStats } from "@/components/LiveCheckinStats";
import { EventSummaryCards } from "@/components/EventSummaryCards";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { PlanPanel } from "@/components/PlanPanel";
import { WhatsAppSection } from "@/components/WhatsAppSection";
import { getPeopleCap, hasActiveAddon } from "@/lib/addons";
import { organizerIsAdFree } from "@/lib/ads";
import { AdSlot } from "@/components/AdSlot";
import { CapacityCard } from "@/components/upsell/CapacityCard";
import { CheckoutReturn } from "@/components/upsell/CheckoutReturn";
import { AgeSummaryCard } from "@/components/AgeSummaryCard";
import { DietarySummaryCard } from "@/components/DietarySummaryCard";
import { summarizeAges } from "@/lib/ages";
import { CalcShoppingCard } from "@/components/CalcShoppingCard";
import { formatInEventTimeZone } from "@/lib/dates";

const STATUS_LABEL: Record<string, string> = {
  active: "Ativo",
  cancelled: "Cancelado",
  archived: "Arquivado",
};

function formatDate(iso: string) {
  return formatInEventTimeZone(iso, {
    dateStyle: "full",
    timeStyle: "short",
  });
}

export default async function EventDetailPage({
  params,
}: {
  params: { id: string };
}) {
  await requireUser();
  const supabase = getSupabaseServerClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  const publicUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/e/${event.public_token}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  let validatorLinks: ValidatorLink[] = [];
  let checkedInCount = 0;
  let manualCount = 0;

  const [{ count: totalGuestsCount }, { count: yesCount }] = await Promise.all([
    supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("event_id", event.id),
    supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("event_id", event.id)
      .eq("response", "yes"),
  ]);
  const confirmedCount = yesCount ?? 0;
  const peopleCap = await getPeopleCap(supabase, event.id);

  let ageSummary = null;
  if (event.ask_age) {
    const { data: confirmedAges } = await supabase
      .from("guests")
      .select("age")
      .eq("event_id", event.id)
      .eq("response", "yes");
    ageSummary = summarizeAges((confirmedAges ?? []).map((g) => g.age), event.child_age_limit);
  }
  const effectiveMax = Math.min(event.max_people, peopleCap);

  // Restrições alimentares dos grupos confirmados (ficam no titular).
  let dietaryItems: { name: string; dietary: string; partySize: number }[] | null = null;
  if (event.ask_dietary) {
    const { data: confirmedParty } = await supabase
      .from("guests")
      .select("id, name, main_guest_id, dietary_restrictions")
      .eq("event_id", event.id)
      .eq("response", "yes")
      .order("created_at", { ascending: true });
    const companionsByMain = new Map<string, number>();
    for (const g of confirmedParty ?? []) {
      if (g.main_guest_id) companionsByMain.set(g.main_guest_id, (companionsByMain.get(g.main_guest_id) ?? 0) + 1);
    }
    dietaryItems = (confirmedParty ?? [])
      .filter((g) => !g.main_guest_id && g.dietary_restrictions)
      .map((g) => ({
        name: g.name,
        dietary: g.dietary_restrictions ?? "",
        partySize: 1 + (companionsByMain.get(g.id) ?? 0),
      }));
  }

  if (event.anti_penetra) {
    const nowIso = new Date().toISOString();
    const [{ data: activeLinks }, { count: usedCount }, { count: manualUsed }] = await Promise.all([
      supabase
        .from("access_links")
        .select("id, token, label, expires_at")
        .eq("event_id", event.id)
        .eq("kind", "validator")
        .eq("revoked", false)
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .order("created_at", { ascending: false }),
      supabase
        .from("credentials")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id)
        .eq("status", "used"),
      supabase
        .from("credentials")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id)
        .eq("status", "used")
        .eq("checkin_method", "manual"),
    ]);

    validatorLinks = (activeLinks ?? []).map((link) => ({
      id: link.id,
      token: link.token,
      label: link.label,
      url: `${appUrl}/v/${link.token}`,
      expires_at: link.expires_at,
    }));
    checkedInCount = usedCount ?? 0;
    manualCount = manualUsed ?? 0;
  }

  const [whatsappActive, adsRemoved, panelAdFree, { data: dismissals }] = await Promise.all([
    hasActiveAddon(supabase, event.id, "whatsapp"),
    hasActiveAddon(supabase, event.id, "remove_ads"),
    organizerIsAdFree(supabase),
    // Ofertas a que o organizador já respondeu "Agora não" (RLS: só as dele).
    supabase
      .from("funnel_events")
      .select("addon")
      .eq("event_id", event.id)
      .eq("step", "dismissed"),
  ]);
  const dismissed = new Set((dismissals ?? []).map((d) => d.addon));
  const eventActive = event.status === "active";
  const listMode = event.invite_mode === "list";

  return (
    <>
      <AppHeader title={event.title} backHref="/dashboard" backLabel="Meus eventos" />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <Suspense fallback={null}>
          <div className="mb-4 empty:hidden">
            <CheckoutReturn eventId={event.id} />
          </div>
        </Suspense>
        <div className="overflow-hidden rounded-card bg-card shadow-card">
          {event.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.image_url} alt={event.title} className="h-40 w-full object-cover sm:h-52" />
          )}

          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <h1 className="font-display text-2xl text-ink">{event.title}</h1>
              <div className="mt-1.5 flex shrink-0 flex-wrap justify-end gap-1.5">
                {adsRemoved && <StatusBadge label="Sem anúncios" tone="mint" />}
                <StatusBadge
                  label={STATUS_LABEL[event.status] ?? event.status}
                  tone={eventStatusTone(event.status)}
                />
              </div>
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

            <TicketDivider className="my-5" />

            {listMode ? (
              <p className="rounded-2xl bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
                <strong className="font-semibold text-ink">Lista de convidados:</strong> cada pessoa
                cadastrada em Convidados recebe um link pessoal para confirmar. O link geral do
                evento não aceita nomes novos.
              </p>
            ) : (
              <ShareLinkCard
                eventId={event.id}
                eventTitle={event.title}
                url={publicUrl}
                offerRemoveAds={eventActive && !adsRemoved && !dismissed.has("remove_ads")}
              />
            )}

            <div className="mt-5 flex gap-3">
              <Button href={`/events/${event.id}/edit`} variant="secondary">
                Editar
              </Button>
              <CancelEventButton eventId={event.id} disabled={event.status === "cancelled"} />
            </div>
          </div>
        </div>

        <section className="mt-6 space-y-3">
          <CapacityCard
            eventId={event.id}
            confirmed={confirmedCount}
            effectiveMax={effectiveMax}
            peopleCap={peopleCap}
            active={event.status === "active"}
          />
          <EventSummaryCards
            total={totalGuestsCount ?? 0}
            confirmed={confirmedCount}
            checkedIn={checkedInCount}
            antiPenetra={event.anti_penetra}
          />
          {ageSummary && <AgeSummaryCard summary={ageSummary} />}
          {dietaryItems && <DietarySummaryCard items={dietaryItems} />}
          {event.status !== "cancelled" && (
            <CalcShoppingCard
              snapshot={event.calc_snapshot}
              confirmed={confirmedCount}
              // Só divide adultos/crianças se todos os confirmados informaram a idade.
              split={
                ageSummary && ageSummary.unknown === 0
                  ? { adultos: ageSummary.adults, criancas: ageSummary.children }
                  : undefined
              }
            />
          )}
        </section>

        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg text-ink">Plano do evento</h2>
          <Suspense
            fallback={
              <div className="rounded-card border border-line bg-card p-5 text-sm text-ink-muted">
                Carregando plano…
              </div>
            }
          >
            <PlanPanel eventId={event.id} eventTitle={event.title} />
          </Suspense>
        </section>

        {event.anti_penetra && (
          <section className="mt-8">
            <h2 className="mb-3 font-display text-lg text-ink">Controle de acesso</h2>
            <div className="space-y-4">
              <LiveCheckinStats
                eventId={event.id}
                initialConfirmed={confirmedCount}
                initialCheckedIn={checkedInCount}
                initialManual={manualCount}
              />
              <ValidatorLinkPanel eventId={event.id} initialLinks={validatorLinks} />
            </div>
          </section>
        )}

        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg text-ink">Convidados</h2>
            <ExportCsvButton eventId={event.id} />
          </div>
          <GuestList
            eventId={event.id}
            antiPenetra={event.anti_penetra}
            inviteMode={event.invite_mode}
            appUrl={appUrl}
            defaultCompanions={event.default_companions}
            eventActive={eventActive}
            publicToken={event.public_token}
            askAge={event.ask_age}
          />
        </section>

        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg text-ink">Convite por WhatsApp</h2>
          <WhatsAppSection
            eventId={event.id}
            eventTitle={event.title}
            eventDateIso={event.event_date}
            publicToken={event.public_token}
            appUrl={appUrl}
            antiPenetra={event.anti_penetra}
            inviteMode={event.invite_mode}
            initialTemplate={event.whatsapp_message_template}
            active={whatsappActive}
            eventActive={eventActive}
            offerDismissed={dismissed.has("whatsapp")}
          />
        </section>

        <AdSlot hideAds={panelAdFree} className="mt-10" />
      </main>
    </>
  );
}
