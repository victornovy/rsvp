/**
 * Paletas da página do convite (/e/:public_token e /c/:guestToken).
 *
 * As chaves são repetidas no `check` de `events.theme`
 * (migração 20261221003000_invite_theme_dietary.sql);
 * supabase/tests/db-integration.sh falha se as duas listas divergirem.
 *
 * - `hero`: fundo da capa quando o evento não tem imagem.
 * - `accent`: textos de destaque e números da contagem, sobre `paper`
 *   (contraste de pelo menos 4,5:1).
 * - `paper`: fundo da página.
 * - `soft`: fundo dos blocos de destaque (contagem, botões de mapa/agenda).
 */
export const EVENT_THEMES = {
  ameixa: { label: "Ameixa", hero: "#3F1832", accent: "#B8410F", paper: "#EEF0EE", soft: "#FBE4D8" },
  rosa: { label: "Rosa", hero: "#8E3B5A", accent: "#9A2F55", paper: "#F7EEF1", soft: "#F3DCE4" },
  oliva: { label: "Oliva", hero: "#2F4A3A", accent: "#2E6247", paper: "#EEF2EE", soft: "#DCE9DF" },
  marinho: { label: "Marinho", hero: "#1E3557", accent: "#2A5088", paper: "#EDF0F5", soft: "#DCE4F1" },
  dourado: { label: "Dourado", hero: "#4A3A1C", accent: "#7F5D12", paper: "#F5F1E7", soft: "#EEE3C6" },
  grafite: { label: "Grafite", hero: "#23272B", accent: "#454C52", paper: "#EFEFEF", soft: "#E0E2E3" },
} as const;

export type EventThemeKey = keyof typeof EVENT_THEMES;
export type EventTheme = (typeof EVENT_THEMES)[EventThemeKey];

export const EVENT_THEME_KEYS = Object.keys(EVENT_THEMES) as [EventThemeKey, ...EventThemeKey[]];
export const DEFAULT_EVENT_THEME: EventThemeKey = "ameixa";

/** Tema salvo → paleta. Valor desconhecido (ou banco antes da migração) cai no padrão. */
export function resolveEventTheme(key: string | null | undefined): EventTheme {
  return key && key in EVENT_THEMES ? EVENT_THEMES[key as EventThemeKey] : EVENT_THEMES[DEFAULT_EVENT_THEME];
}
