import { BRAND_DOMAIN, BRAND_NAME } from "@rsvp/brand";

/**
 * "Adicionar à agenda" e "abrir no mapa" da página do convite.
 *
 * O evento só tem horário de início; para a agenda usamos uma duração
 * padrão. As datas vão em UTC (sufixo Z), então a agenda de cada convidado
 * mostra o horário certo no fuso dele.
 */
export const DEFAULT_EVENT_DURATION_HOURS = 4;

export interface CalendarEvent {
  title: string;
  startIso: string;
  location: string | null;
  description: string | null;
  /** Link do convite, para voltar a ele pela agenda. */
  url: string;
}

/** 2026-12-21T21:00:00.000Z → 20261221T210000Z */
function toCalendarUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function range(startIso: string) {
  const start = new Date(startIso);
  const end = new Date(start.getTime() + DEFAULT_EVENT_DURATION_HOURS * 3_600_000);
  return { start: toCalendarUtc(start), end: toCalendarUtc(end) };
}

function detailsText(event: CalendarEvent) {
  return [event.description?.trim(), `Convite: ${event.url}`].filter(Boolean).join("\n\n");
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const { start, end } = range(event.startIso);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${start}/${end}`,
    details: detailsText(event),
  });
  if (event.location) params.set("location", event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Escapa texto para um valor de propriedade iCalendar (RFC 5545, 3.3.11). */
function icsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** Quebra linhas acima de 75 octetos (RFC 5545, 3.1). */
function foldLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuação começa com espaço
    if (currentBytes + size > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** Arquivo .ics (Apple Calendar, Outlook e qualquer outra agenda). */
export function buildIcs(event: CalendarEvent & { id: string; cancelled?: boolean }): string {
  const { start, end } = range(event.startIso);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${BRAND_NAME}//Convite//PT-BR`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@${BRAND_DOMAIN}`,
    `DTSTAMP:${toCalendarUtc(new Date())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${icsText(event.title)}`,
    `DESCRIPTION:${icsText(detailsText(event))}`,
    ...(event.location ? [`LOCATION:${icsText(event.location)}`] : []),
    `URL:${event.url}`,
    `STATUS:${event.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function googleMapsUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}

export function wazeUrl(location: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(location)}&navigate=yes`;
}
