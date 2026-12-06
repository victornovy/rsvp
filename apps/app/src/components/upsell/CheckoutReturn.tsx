"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ADDON_LABELS, isPurchasableAddon, type AddonId } from "@/lib/pricing";
import { startCheckout } from "@/lib/checkout-client";
import { BILLING_CHANGED_EVENT } from "@/lib/plan-events";
import { useToast } from "@/components/ui/Toast";

type State = "waiting" | "pending" | "approved" | "rejected";

interface Status {
  state: State;
  addon: AddonId;
  peopleLimit: number | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAST_POLL_MS = 2500;
const SLOW_POLL_MS = 10000;
const FAST_WINDOW_MS = 60000;
const RETURN_PARAMS = [
  "checkout",
  "collection_id",
  "collection_status",
  "payment_id",
  "status",
  "external_reference",
  "payment_type",
  "merchant_order_id",
  "preference_id",
  "site_id",
  "processing_mode",
  "merchant_account_id",
];

function addonLabel(status: Status) {
  if (status.addon === "scale") return `${status.peopleLimit} vagas`;
  return ADDON_LABELS[status.addon] ?? "add-on";
}

/**
 * Volta do Mercado Pago (`/events/:id?checkout=<id>`). Não acredita no
 * `status` que o Mercado Pago põe na URL: pergunta ao servidor, que só
 * responde "aprovado" depois que o webhook confirmou o pagamento na API
 * deles e ativou o add-on.
 */
export function CheckoutReturn({ eventId }: { eventId: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();

  const [checkoutId] = useState(() => {
    const raw = searchParams.get("checkout");
    return raw && UUID_RE.test(raw) ? raw : null;
  });
  const [status, setStatus] = useState<Status | null>(null);
  const [slow, setSlow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const startedAt = useRef(Date.now());

  // Limpa da URL o checkout e os parâmetros que o Mercado Pago acrescenta na
  // volta (mantém qualquer outro), para um recarregamento não repetir o aviso.
  useEffect(() => {
    const kept = new URLSearchParams(searchParams.toString());
    RETURN_PARAMS.forEach((key) => kept.delete(key));
    if (kept.toString() !== searchParams.toString()) {
      const query = kept.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!checkoutId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      const res = await fetch(`/api/events/${eventId}/checkout-status?checkout=${checkoutId}`).catch(() => null);
      if (cancelled) return;
      const json = res?.ok ? ((await res.json()) as Status) : null;

      if (json) {
        setStatus(json);
        if (json.state === "approved") {
          window.dispatchEvent(new Event(BILLING_CHANGED_EVENT));
          router.refresh();
          return;
        }
        if (json.state === "rejected") return;
      } else if (res && res.status === 404) {
        return;
      }

      const elapsed = Date.now() - startedAt.current;
      if (elapsed > FAST_WINDOW_MS) setSlow(true);
      timer = setTimeout(poll, elapsed > FAST_WINDOW_MS ? SLOW_POLL_MS : FAST_POLL_MS);
    }

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkoutId, eventId, router]);

  async function retry() {
    if (!status || !isPurchasableAddon(status.addon)) return;
    setRetrying(true);
    const result = await startCheckout(eventId, status.addon, status.peopleLimit ?? undefined, "plan_panel");
    if (!result.ok) {
      setRetrying(false);
      toast.error(result.message);
    }
  }

  if (!checkoutId || dismissed) return null;

  const state: State = status?.state ?? "waiting";
  const close = (
    <button
      type="button"
      onClick={() => setDismissed(true)}
      className="-mr-1 -mt-1 rounded-full px-2 text-lg leading-none text-ink-faint hover:text-ink"
      aria-label="Fechar aviso"
    >
      ×
    </button>
  );

  if (state === "approved" && status) {
    return (
      <div className="animate-fade-up rounded-card border border-mint/30 bg-mint-light p-5" role="status" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <p className="font-display text-lg text-ink">
            {status.addon === "scale" ? `Pronto! Até ${status.peopleLimit} pessoas 🎉` : `Pronto! ${addonLabel(status)} ativado 🎉`}
          </p>
          {close}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
          Pagamento confirmado.{" "}
          {status.addon === "scale"
            ? `Seu evento já aceita até ${status.peopleLimit} confirmações. Quer menos? Dá para reduzir em Editar.`
            : "Já está valendo para este evento."}{" "}
          O comprovante chega por e-mail, enviado pelo Mercado Pago.
        </p>
      </div>
    );
  }

  if (state === "pending" && status) {
    return (
      <div className="rounded-card border border-amber/30 bg-amber-light p-5" role="status" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold text-ink">Aguardando a confirmação do pagamento</p>
          {close}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
          Se você pagou com Pix, assim que o banco confirmar liberamos {addonLabel(status)} automaticamente — não
          precisa fazer mais nada. Se fechou o Pix sem pagar, é só gerar um novo.
        </p>
        <Button size="sm" variant="secondary" className="mt-3" onClick={retry} disabled={retrying}>
          {retrying ? "Abrindo…" : "Gerar novo pagamento"}
        </Button>
      </div>
    );
  }

  if (state === "rejected" && status) {
    return (
      <div className="rounded-card border border-clay/30 bg-clay-light p-5" role="status" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold text-ink">O pagamento não foi aprovado</p>
          {close}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
          Nada mudou no seu evento. Você pode tentar de novo com outro cartão ou com Pix.
        </p>
        <Button size="sm" variant="secondary" className="mt-3" onClick={retry} disabled={retrying}>
          {retrying ? "Abrindo…" : "Tentar de novo"}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-card border border-line bg-card p-5" role="status" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-guava/25 border-t-guava"
            aria-hidden="true"
          />
          <p className="font-semibold text-ink">Confirmando seu pagamento…</p>
        </div>
        {close}
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
        {slow
          ? "Ainda não recebemos a confirmação do Mercado Pago. Se você concluiu o pagamento, ele aparece aqui em alguns minutos — pode sair desta página sem problema."
          : "Costuma levar poucos segundos. Pode continuar usando o app — avisamos aqui assim que o Mercado Pago confirmar."}
      </p>
    </div>
  );
}
