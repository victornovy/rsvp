import { BRAND_NAME } from "@rsvp/brand";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CalendarIcon, PinIcon } from "@/components/icons";
import { AdSlot } from "@/components/AdSlot";
import { Countdown } from "@/components/invite/Countdown";
import { formatInEventTimeZone } from "@/lib/dates";
import { resolveEventTheme } from "@/lib/event-themes";
import { googleCalendarUrl, googleMapsUrl, wazeUrl } from "@/lib/calendar";

export interface InviteEventInfo {
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  image_url: string | null;
  status: string;
  public_token: string;
  /** Ausente se o banco ainda não tem a coluna: cai no tema padrão. */
  theme?: string | null;
}

const actionClass =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:opacity-80";

/**
 * Moldura da página do convite, comum ao link aberto (/e/:public_token) e
 * ao convite pessoal (/c/:guestToken): capa, título, data com "adicionar à
 * agenda", local com mapa, contagem regressiva e descrição. O formulário de
 * resposta entra em `children`.
 */
export function InvitePage({
  event,
  eyebrow,
  adsRemoved,
  children,
}: {
  event: InviteEventInfo;
  eyebrow: string;
  adsRemoved: boolean;
  children: React.ReactNode;
}) {
  const theme = resolveEventTheme(event.theme);
  const cancelled = event.status === "cancelled";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const marketingUrl = process.env.NEXT_PUBLIC_MARKETING_URL ?? "#";
  const calendarEvent = {
    title: event.title,
    startIso: event.event_date,
    location: event.location,
    description: event.description,
    url: `${appUrl}/e/${event.public_token}`,
  };
  const actionStyle = { backgroundColor: theme.soft, color: theme.accent };

  return (
    <main
      className="min-h-screen"
      // --invite-paper: os recortes do TicketCard (globals.css) usam o fundo do tema.
      style={{ backgroundColor: theme.paper, "--invite-paper": theme.paper } as React.CSSProperties}
    >
      <div className="relative h-56 w-full sm:h-72">
        {event.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.image_url} alt={event.title} className="h-full w-full object-cover" />
        ) : (
          <div
            className="h-full w-full"
            style={{
              backgroundColor: theme.hero,
              backgroundImage: "radial-gradient(rgba(255,255,255,0.10) 1.5px, transparent 1.5px)",
              backgroundSize: "18px 18px",
            }}
          />
        )}
      </div>

      <div
        className="relative -mt-8 rounded-t-[28px] px-5 pb-16 pt-7 sm:px-8"
        style={{ backgroundColor: theme.paper }}
      >
        <div className="mx-auto max-w-lg">
          <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: theme.accent }}>
            {eyebrow}
          </p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="font-display text-3xl leading-tight text-ink">{event.title}</h1>
            {cancelled && <StatusBadge label="Cancelado" tone="clay" className="mt-2 shrink-0" />}
          </div>

          <div className="mt-3 space-y-3 text-sm text-ink-muted">
            <div>
              <div className="flex items-center gap-2">
                <CalendarIcon width={16} height={16} className="shrink-0 text-ink-faint" />
                {formatInEventTimeZone(event.event_date, { dateStyle: "full", timeStyle: "short" })}
              </div>
              {!cancelled && (
                <div className="mt-1.5 flex flex-wrap gap-2 pl-6">
                  <a
                    href={googleCalendarUrl(calendarEvent)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={actionClass}
                    style={actionStyle}
                  >
                    Google Agenda
                  </a>
                  <a href={`/e/${event.public_token}/agenda`} className={actionClass} style={actionStyle}>
                    iPhone e outras agendas
                  </a>
                </div>
              )}
            </div>
            {event.location && (
              <div>
                <div className="flex items-center gap-2">
                  <PinIcon width={16} height={16} className="shrink-0 text-ink-faint" />
                  {event.location}
                </div>
                {!cancelled && (
                  <div className="mt-1.5 flex flex-wrap gap-2 pl-6">
                    <a
                      href={googleMapsUrl(event.location)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={actionClass}
                      style={actionStyle}
                    >
                      Ver no mapa
                    </a>
                    <a
                      href={wazeUrl(event.location)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={actionClass}
                      style={actionStyle}
                    >
                      Ir com Waze
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {!cancelled && <Countdown eventDateIso={event.event_date} accent={theme.accent} soft={theme.soft} />}

          {event.description && (
            <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink">{event.description}</p>
          )}

          <div className="mt-8">{children}</div>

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
