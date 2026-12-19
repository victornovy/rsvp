import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { createSupabaseServiceClient } from "@rsvp/db";
import type { Guest } from "@rsvp/db";
import { ensureCredential } from "@/lib/credentials";
import { StatusBadge, credentialTone, CREDENTIAL_STATUS_LABEL } from "@/components/ui/StatusBadge";
import { TicketCard } from "@/components/ui/TicketCard";
import { PrintButton } from "@/components/PrintButton";
import { formatInEventTimeZone } from "@/lib/dates";

// Contém o QR de entrada de alguém — nunca deve ser indexada.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

function formatDate(iso: string) {
  return formatInEventTimeZone(iso, { dateStyle: "long", timeStyle: "short" });
}

/**
 * Quem do convite recebe QR: só quem está confirmado, e nada se o convite
 * foi cancelado. Quem desistiu não pode ganhar QR novo só de abrir esta
 * página (o banco também recusa — trigger credentials_enforce_confirmed).
 */
function confirmedParty(titular: Guest, allGuests: Guest[]) {
  if (titular.cancelled_at) return [];
  return [titular, ...allGuests.filter((g) => g.main_guest_id === titular.id)].filter(
    (person) => person.response === "yes",
  );
}

function NoCredential({ title, message }: { title: string; message: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-2 px-4 text-center">
      <p className="font-display text-xl text-ink">{title}</p>
      <p className="text-sm text-ink-muted">{message}</p>
    </main>
  );
}

export default async function CredentialPage({
  params,
}: {
  params: { public_token: string; guestToken: string };
}) {
  const supabase = createSupabaseServiceClient();

  const { data: event } = await supabase
    .from("events")
    .select("id, title, anti_penetra, event_date, location")
    .eq("public_token", params.public_token)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  const { data: guest } = await supabase
    .from("guests")
    .select("*")
    .eq("guest_token", params.guestToken)
    .eq("event_id", event.id)
    .maybeSingle();

  if (!guest) {
    notFound();
  }

  let titular = guest;
  if (guest.main_guest_id) {
    const { data: mainGuest } = await supabase
      .from("guests")
      .select("*")
      .eq("id", guest.main_guest_id)
      .maybeSingle();
    if (mainGuest) titular = mainGuest;
  }

  const { data: eventGuests } = await supabase
    .from("guests")
    .select("*")
    .eq("event_id", event.id);

  const party = confirmedParty(titular, eventGuests ?? []);

  if (party.length === 0) {
    return (
      <NoCredential
        title="Presença não confirmada"
        message={`Não há credencial ativa para este convite de ${event.title}. Se você vai, confirme sua presença pelo link do convite.`}
      />
    );
  }

  if (!event.anti_penetra) {
    return (
      <NoCredential
        title="Sem credencial para este evento"
        message={`${event.title} não usa controle de acesso por QR — sua presença já está confirmada.`}
      />
    );
  }

  const people = await Promise.all(
    party.map(async (person) => {
      const credential = await ensureCredential(supabase, event.id, person.id);
      const qrDataUrl = await QRCode.toDataURL(credential.qr_token, {
        margin: 1,
        width: 260,
        color: { dark: "#17191B", light: "#FFFFFF" },
      });
      return { person, credential, qrDataUrl };
    }),
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 py-10 print:py-0">
      <div className="text-center">
        <p className="font-mono text-[11px] uppercase tracking-widest text-guava">Sua credencial</p>
        <h1 className="mt-1 font-display text-2xl text-ink">{event.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {formatDate(event.event_date)}
          {event.location ? ` · ${event.location}` : ""}
        </p>
        <p className="mt-1 text-sm text-ink-muted print:hidden">
          Mostre o QR na entrada. {people.length > 1 ? "Cada pessoa tem o seu." : ""}
        </p>
        <div className="mt-4 print:hidden">
          <PrintButton label={people.length > 1 ? "Imprimir credenciais" : "Imprimir credencial"} />
        </div>
      </div>

      {people.map(({ person, credential, qrDataUrl }) => (
        <TicketCard key={person.id} notchTop={40} className="p-6 text-center print:break-inside-avoid print:shadow-none">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-faint">
            {person.main_guest_id ? "Acompanhante" : "Titular"}
          </p>
          <p className="mt-1 font-display text-lg text-ink">{person.name}</p>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt={`QR de entrada de ${person.name}`}
            className="mx-auto mt-4 h-56 w-56 rounded-2xl border border-line"
          />

          <div className="mt-4 flex items-center justify-center gap-2 print:hidden">
            <StatusBadge
              label={CREDENTIAL_STATUS_LABEL[credential.status] ?? credential.status}
              tone={credentialTone(credential.status)}
            />
          </div>

          <a
            href={qrDataUrl}
            download={`credencial-${person.name.replace(/\s+/g, "-").toLowerCase()}.png`}
            className="mt-5 inline-flex items-center justify-center rounded-full border border-line bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:border-ink/30 print:hidden"
          >
            Baixar QR
          </a>
        </TicketCard>
      ))}
    </main>
  );
}
