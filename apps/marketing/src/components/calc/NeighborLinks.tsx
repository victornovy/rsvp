import Link from "next/link";
import { CAMINHO_CALC, NOME_CALC, type CalcTipo } from "@rsvp/calc";
import { PAGINAS, slugPreCalculada, vizinhos } from "@/lib/calc-pages";

/** Links para os N vizinhos (páginas pré-calculadas) e para as calculadoras irmãs. */
export function NeighborLinks({ tipo, n }: { tipo: CalcTipo; n?: number }) {
  const pagina = PAGINAS[tipo];
  const ns = vizinhos(pagina, n);
  return (
    <nav aria-label="Outras calculadoras" className="space-y-6 print:hidden">
      {ns.length > 0 && (
        <div>
          <h2 className="font-display text-lg text-ink">
            {n ? "Outros tamanhos de festa" : `${pagina.nome}: contas prontas`}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {ns.map((x) => (
              <li key={x}>
                <Link
                  href={`${pagina.caminho}/${slugPreCalculada(pagina, x)}`}
                  className="inline-flex rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-guava hover:text-guava"
                >
                  Para {x} {pagina.unidade}
                </Link>
              </li>
            ))}
            {n && (
              <li>
                <Link
                  href={pagina.caminho}
                  className="inline-flex rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-guava hover:text-guava"
                >
                  Outro número
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
      <div>
        <h2 className="font-display text-lg text-ink">Calcule também</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {pagina.irmas.map((irma) => (
            <li key={irma}>
              <Link
                href={CAMINHO_CALC[irma]}
                className="block h-full rounded-2xl border border-line bg-card p-4 transition hover:border-guava"
              >
                <span className="font-display text-base text-ink">{NOME_CALC[irma]}</span>
                <span className="mt-1 block text-xs text-ink-muted">{PAGINAS[irma].resumo}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
