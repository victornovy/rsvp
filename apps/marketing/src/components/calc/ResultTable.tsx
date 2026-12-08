import { formatBRL, formatQuantidade, type CalcItem } from "@rsvp/calc";

/** Lista de compras: item | quantidade | como comprar | custo, agrupada por categoria. */
export function ResultTable({ itens }: { itens: CalcItem[] }) {
  if (itens.length === 0) {
    return (
      <p className="rounded-card border border-line bg-card p-5 text-sm text-ink-muted">
        Marque ao menos um item e informe quantas pessoas vão para ver a lista de compras.
      </p>
    );
  }
  const categorias = Array.from(new Set(itens.map((i) => i.categoria)));
  return (
    <div className="overflow-hidden rounded-card border border-line bg-card">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Lista de compras</caption>
        <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              Item
            </th>
            <th scope="col" className="px-2 py-2.5 font-semibold">
              Comprar
            </th>
            <th scope="col" className="px-4 py-2.5 text-right font-semibold">
              Custo
            </th>
          </tr>
        </thead>
        {categorias.map((categoria) => (
          <tbody key={categoria} className="border-b border-line last:border-0">
            <tr>
              <th
                scope="colgroup"
                colSpan={3}
                className="bg-paper/60 px-4 py-1.5 font-mono text-[11px] font-normal uppercase tracking-widest text-guava-dark"
              >
                {categoria}
              </th>
            </tr>
            {itens
              .filter((i) => i.categoria === categoria)
              .map((i) => (
                <tr key={i.id} className="align-top">
                  <th scope="row" className="px-4 py-2.5 font-normal">
                    <span className="block text-ink">{i.nome}</span>
                    <span className="text-xs text-ink-faint">precisa de {formatQuantidade(i)}</span>
                  </th>
                  <td className="px-2 py-2.5 text-ink">{i.compra}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-ink-muted">
                    {i.nota ? <span className="font-sans text-xs">{i.nota}</span> : formatBRL(i.custoEstimado)}
                  </td>
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
