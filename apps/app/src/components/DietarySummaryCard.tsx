/** Quantos itens mostrar no painel; a lista completa sai no CSV. */
const MAX_SHOWN = 30;

/**
 * Restrições alimentares dos grupos confirmados (opção "perguntar restrições
 * alimentares"), para repassar ao buffet.
 */
export function DietarySummaryCard({
  items,
}: {
  items: { name: string; dietary: string; partySize: number }[];
}) {
  const shown = items.slice(0, MAX_SHOWN);
  return (
    <div className="rounded-card border border-line bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
        Restrições alimentares
      </p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">
          Nenhum convidado confirmado informou restrição até agora.
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {shown.map((item, index) => (
              <li key={index} className="rounded-2xl bg-paper px-3.5 py-2.5 text-sm">
                <p className="font-medium text-ink">
                  {item.name}
                  {item.partySize > 1 && (
                    <span className="font-normal text-ink-muted"> · grupo de {item.partySize}</span>
                  )}
                </p>
                <p className="mt-0.5 whitespace-pre-line text-ink-muted">{item.dietary}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            {items.length > MAX_SHOWN
              ? `Mostrando ${MAX_SHOWN} de ${items.length}. A lista completa está na planilha (Exportar CSV).`
              : "Também na planilha (Exportar CSV), na coluna restricao_alimentar."}
          </p>
        </>
      )}
    </div>
  );
}
