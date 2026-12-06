/**
 * Identidade da marca — fonte única para app e marketing (como
 * `@rsvp/pricing` é para preços). Nome, domínio, contato e a geometria do
 * ícone (o "Selo") vivem só aqui; os componentes de cada app só desenham.
 *
 * Os nomes internos do monorepo (`@rsvp/*`, `/api/rsvp/*`, tabelas) não
 * seguem a marca de propósito — são identificadores, não texto exibido.
 */

export const BRAND_NAME = "Confirma Presença";
export const BRAND_TAGLINE = "Sua lista de convidados, sem penetra.";
export const BRAND_DOMAIN = "confirmapresenca.com.br";
export const CONTACT_EMAIL = `contato@${BRAND_DOMAIN}`;

export const BRAND_COLORS = {
  plum: "#3F1832",
  guava: "#E2551F",
  /** Goiaba clara para texto/detalhes sobre ameixa (6,5:1; o `guava` dá 4,0:1). */
  guavaOnDark: "#FF8A4C",
  paper: "#EEF0EE",
} as const;

/**
 * Ícone "Selo" num viewBox 0 0 64 64: quadrado arredondado ameixa, check
 * branco e o ponto goiaba (herança do "." da marca antiga). Mantenha em
 * sincronia com `apps/{app,marketing}/src/app/icon.svg` e `docs/brand/`.
 */
export const BRAND_MARK = {
  viewBox: "0 0 64 64",
  tile: { x: 4, y: 4, size: 56, radius: 16 },
  check: "M18 33.5 26.5 42 44 23",
  checkWidth: 6,
  dot: { cx: 48, cy: 44, r: 4.5 },
} as const;
