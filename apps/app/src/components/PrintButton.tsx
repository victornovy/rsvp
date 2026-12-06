"use client";

/** Abre a impressão do navegador (ou "Salvar como PDF"). Some no papel. */
export function PrintButton({ label = "Imprimir" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white transition hover:bg-ink/90 print:hidden"
    >
      {label}
    </button>
  );
}
