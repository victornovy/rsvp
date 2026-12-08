import { JsonLd } from "@/components/JsonLd";
import type { Pergunta } from "@/lib/calc-pages";

/** Perguntas frequentes visíveis + JSON-LD FAQPage com o mesmo texto. */
export function FaqSchema({ perguntas }: { perguntas: Pergunta[] }) {
  return (
    <section aria-labelledby="faq" className="print:hidden">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: perguntas.map((p) => ({
            "@type": "Question",
            name: p.pergunta,
            acceptedAnswer: { "@type": "Answer", text: p.resposta },
          })),
        }}
      />
      <h2 id="faq" className="font-display text-2xl text-ink">
        Perguntas frequentes
      </h2>
      <div className="mt-4 divide-y divide-line rounded-card border border-line bg-card">
        {perguntas.map((p) => (
          <details key={p.pergunta} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-medium text-ink">
              <h3 className="text-base">{p.pergunta}</h3>
              <span aria-hidden className="text-guava transition group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{p.resposta}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
