import { BRAND_COLORS, BRAND_MARK, BRAND_NAME } from "@rsvp/brand";

/**
 * Ícone da marca ("Selo"). `inverted` = versão para fundo ameixa: o
 * quadrado vira branco translúcido para não sumir no fundo.
 */
export function BrandMark({
  size = 28,
  inverted = false,
  className,
}: {
  size?: number;
  inverted?: boolean;
  className?: string;
}) {
  const { tile, dot } = BRAND_MARK;
  return (
    <svg
      viewBox={BRAND_MARK.viewBox}
      width={size}
      height={size}
      className={className}
      aria-hidden
      focusable="false"
    >
      <rect
        x={tile.x}
        y={tile.y}
        width={tile.size}
        height={tile.size}
        rx={tile.radius}
        fill={inverted ? "#FFFFFF" : BRAND_COLORS.plum}
        fillOpacity={inverted ? 0.12 : 1}
      />
      <path
        d={BRAND_MARK.check}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={BRAND_MARK.checkWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={BRAND_COLORS.guava} />
    </svg>
  );
}

/**
 * Logo completo: ícone + "Confirma Presença." em Fraunces itálico, com o
 * ponto em goiaba. O tamanho do texto vem do `className` do chamador; o
 * ícone acompanha em `em`.
 */
export function Logo({
  inverted = false,
  showMark = true,
  className = "",
}: {
  inverted?: boolean;
  showMark?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-[0.4em] whitespace-nowrap font-display font-medium italic leading-none tracking-tight ${
        inverted ? "text-white" : "text-plum"
      } ${className}`}
    >
      {showMark && <BrandMark inverted={inverted} className="h-[1.6em] w-[1.6em] shrink-0" />}
      <span>
        {BRAND_NAME}
        <span className="not-italic text-guava">.</span>
      </span>
    </span>
  );
}
