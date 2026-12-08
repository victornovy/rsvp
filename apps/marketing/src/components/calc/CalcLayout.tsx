import Link from "next/link";
import {
  calcularEstado,
  estadoPadrao,
  formatBRL,
  type CalcResult,
  type CalcTipo,
} from "@rsvp/calc";
import { AdSlot } from "@/components/AdSlot";
import { JsonLd } from "@/components/JsonLd";
import { PAGINAS, slugPreCalculada } from "@/lib/calc-pages";
import { linkCalculadora } from "@/lib/calc-links";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { CalcApp } from "./CalcApp";
import { ResultadoLista } from "./ResultadoLista";
import { FaqSchema } from "./FaqSchema";
import { NeighborLinks } from "./NeighborLinks";
import { RelatedPosts } from "./RelatedPosts";

/**
 * Página de calculadora (interativa ou pré-calculada para N). Ordem fixa:
 * pergunta (h1) → resposta direta → anúncio 1 → calculadora → resultado →
 * convite para criar a lista (sempre antes de outro anúncio) → anúncio 2 →
 * variações/vizinhos → como calculamos → anúncio 3 → FAQ → leia também.
 * No máximo 3 anúncios, nunca entre o resultado e o convite.
 */
export function CalcLayout({ tipo, n }: { tipo: CalcTipo; n?: number }) {
  const pagina = PAGINAS[tipo];
  const estado = estadoPadrao(tipo, n ?? pagina.nPadrao);
  const resultado = calcularEstado(estado);
  const path = n ? `${pagina.caminho}/${slugPreCalculada(pagina, n)}` : pagina.caminho;
  const url = `${SITE_URL}${path}`;

  const migalhas = [
    { nome: "Início", href: "/" },
    { nome: "Calculadoras", href: "/calculadoras" },
    { nome: pagina.nome, href: pagina.caminho },
    ...(n ? [{ nome: `Para ${n} ${pagina.unidade}`, href: path }] : []),
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: migalhas.map((m, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: m.nome,
            item: `${SITE_URL}${m.href === "/" ? "" : m.href}`,
          })),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `Calculadora de ${pagina.nome.toLowerCase()} — ${SITE_NAME}`,
          url,
          description: pagina.descricao(resultado, n),
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Any",
          inLanguage: "pt-BR",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
        }}
      />

      <nav aria-label="Você está em" className="text-sm text-ink-muted print:hidden">
        <ol className="flex flex-wrap items-center gap-1.5">
          {migalhas.map((m, i) => (
            <li key={m.href} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden>›</span>}
              {i === migalhas.length - 1 ? (
                <span aria-current="page" className="text-ink">
                  {m.nome}
                </span>
              ) : (
                <Link href={m.href} className="hover:text-ink">
                  {m.nome}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <header className="mt-6">
        <p className="font-mono text-xs uppercase tracking-widest text-guava">Calculadora grátis</p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">{pagina.h1(n)}</h1>
        <p className="mt-4 text-base leading-relaxed text-ink-muted">{pagina.introducao(resultado, n)}</p>
      </header>

      <AdSlot className="my-8 print:hidden" />

      <div className="mt-8">
        <CalcApp
          inicial={estado}
          n={n}
          resultadoServidor={
            resultado.tipo === "comparecimento" ? undefined : <ResultadoLista estado={estado} resultado={resultado} />
          }
        />
      </div>

      <AdSlot className="my-10 print:hidden" />

      <div className="mt-10 space-y-12">
        {n && pagina.variacoes && <Variacoes tipo={tipo} n={n} />}
        <NeighborLinks tipo={tipo} n={n} />

        <section aria-labelledby="como-calculamos" className="print:hidden">
          <h2 id="como-calculamos" className="font-display text-2xl text-ink">
            Como calculamos
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-muted">
            {pagina.comoCalculamos.map((linha) => (
              <li key={linha}>{linha}</li>
            ))}
          </ul>
        </section>

        <AdSlot className="print:hidden" />

        <FaqSchema perguntas={pagina.faq(n)} />
        <RelatedPosts tipo={tipo} />
      </div>
    </main>
  );
}

/** Mesma festa com outra premissa: mais/menos carne, com/sem crianças… */
function Variacoes({ tipo, n }: { tipo: CalcTipo; n: number }) {
  const pagina = PAGINAS[tipo];
  const linhas = (pagina.variacoes?.(n) ?? []).map((v) => ({
    ...v,
    resultado: calcularEstado(v.estado) as CalcResult,
  }));
  if (linhas.length === 0) return null;
  return (
    <section aria-labelledby="variacoes" className="print:hidden">
      <h2 id="variacoes" className="font-display text-2xl text-ink">
        E se a festa for diferente?
      </h2>
      <div className="mt-4 overflow-hidden rounded-card border border-line bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Variação
              </th>
              <th scope="col" className="px-2 py-2.5 font-semibold">
                Resultado
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                Custo
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {linhas.map((l) => (
              <tr key={l.rotulo} className="align-top">
                <th scope="row" className="px-4 py-2.5 font-normal">
                  <Link href={linkCalculadora(l.estado)} className="text-ink underline decoration-line underline-offset-2 hover:text-guava">
                    {l.rotulo}
                  </Link>
                </th>
                <td className="px-2 py-2.5 text-ink-muted">{l.resultado.destaque}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-ink-muted">
                  {formatBRL(l.resultado.custoTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
