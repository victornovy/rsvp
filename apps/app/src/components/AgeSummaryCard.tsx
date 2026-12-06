import type { AgeSummary } from "@/lib/ages";

/** Adultos x crianças entre os confirmados (opção "perguntar idade"). */
export function AgeSummaryCard({ summary }: { summary: AgeSummary }) {
  const tiles = [
    { label: "Adultos", value: summary.adults },
    {
      label: `Crianças (até ${summary.childAgeLimit} ${summary.childAgeLimit === 1 ? "ano" : "anos"})`,
      value: summary.children,
    },
  ];

  return (
    <div className="rounded-card border border-line bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
        Confirmados por idade
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl bg-paper p-3 text-center">
            <p className="font-mono text-2xl font-semibold text-ink">{tile.value}</p>
            <p className="text-[11px] font-medium text-ink-muted">{tile.label}</p>
          </div>
        ))}
      </div>
      {summary.unknown > 0 && (
        <p className="mt-2 text-xs text-ink-muted">
          {summary.unknown} {summary.unknown === 1 ? "pessoa" : "pessoas"} sem idade informada.
        </p>
      )}
    </div>
  );
}
