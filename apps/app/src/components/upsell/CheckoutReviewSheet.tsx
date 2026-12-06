"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";

export interface ReviewRow {
  label: string;
  value: React.ReactNode;
}

interface CheckoutReviewSheetProps {
  open: boolean;
  heading: string;
  rows: ReviewRow[];
  /** Frase extra na nota de segurança (ex.: o que acontece se desistir). */
  note?: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Revisão antes de ir para o Mercado Pago. Bottom sheet no celular, modal
 * centralizado em telas maiores. Acessível: role="dialog", foco preso
 * dentro, Esc fecha, foco volta para quem abriu.
 */
export function CheckoutReviewSheet({
  open,
  heading,
  rows,
  note,
  confirmLabel = "Continuar para o pagamento",
  busy = false,
  onConfirm,
  onClose,
}: CheckoutReviewSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Lidos por ref para o efeito abaixo rodar só ao abrir/fechar (callbacks
  // inline mudariam a cada render e roubariam o foco).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busyRef.current) {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-ink/45"
        aria-hidden="true"
        onClick={() => !busy && onClose()}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-review-heading"
        className="relative w-full max-w-md animate-fade-up rounded-t-[28px] bg-card px-5 pb-8 pt-3 shadow-card sm:rounded-card sm:pb-6 sm:pt-6"
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <p className="font-mono text-[11px] uppercase tracking-widest text-guava">Revise antes de pagar</p>
        <h2 id="checkout-review-heading" className="mt-1 font-display text-xl text-ink">
          {heading}
        </h2>

        <dl className="mt-4 divide-y divide-line rounded-2xl border border-line text-sm">
          {rows.map((row) => (
            <div key={row.label} className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-ink-muted">{row.label}</dt>
              <dd className="text-right font-semibold text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex gap-2.5 rounded-2xl bg-paper p-3.5 text-[13px] leading-relaxed text-ink-muted">
          <span aria-hidden="true">🔒</span>
          <p>
            O pagamento acontece no ambiente do <b className="text-ink">Mercado Pago</b>. Não vemos nem
            guardamos os dados do seu cartão.{note ? ` ${note}` : ""}
          </p>
        </div>

        <Button
          data-autofocus
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="mt-5 w-full"
        >
          {busy ? "Abrindo o pagamento…" : confirmLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose} disabled={busy} className="mt-2 w-full">
          Voltar
        </Button>
      </div>
    </div>
  );
}
