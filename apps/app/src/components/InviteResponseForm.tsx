"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { TicketCard, TicketDivider } from "@/components/ui/TicketCard";
import { TicketIcon } from "@/components/icons";
import {
  AgeField,
  CompanionFields,
  parseAge,
  toCompanionPayload,
  type CompanionDraft,
} from "@/components/CompanionFields";
import { DietaryField } from "@/components/DietaryField";

type Response = "pending" | "yes" | "no";

const responseCopy: Record<Exclude<Response, "pending">, { label: string; tone: string }> = {
  yes: { label: "Presença confirmada", tone: "border-mint text-mint" },
  no: { label: "Você não vai comparecer", tone: "border-clay text-clay" },
};

/** Resposta do convidado pelo link pessoal (modo lista). */
export function InviteResponseForm({
  guestToken,
  guestName,
  response,
  companionsAllowed,
  initialCompanions,
  credentialUrl,
  askAge = false,
  initialAge = null,
  askDietary = false,
  initialDietary = null,
}: {
  guestToken: string;
  guestName: string;
  response: Response;
  companionsAllowed: number;
  initialCompanions: { name: string; age: number | null }[];
  /** Só quando o evento usa QR na portaria. */
  credentialUrl: string | null;
  /** O organizador pediu a idade (na data do evento) de cada pessoa. */
  askAge?: boolean;
  initialAge?: number | null;
  /** O organizador pediu as restrições alimentares do grupo. */
  askDietary?: boolean;
  initialDietary?: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(response === "pending");
  const [companions, setCompanions] = useState<CompanionDraft[]>(
    initialCompanions.map((c) => ({ name: c.name, age: c.age === null ? "" : String(c.age) })),
  );
  const [age, setAge] = useState(initialAge === null ? "" : String(initialAge));
  const [dietary, setDietary] = useState(initialDietary ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(answer: "yes" | "no") {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/rsvp/invite/${guestToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: answer,
          age: answer === "yes" && askAge ? parseAge(age) : null,
          ...(answer === "yes" && askDietary ? { dietary } : {}),
          companions: answer === "yes" ? toCompanionPayload(companions, askAge) : [],
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        setError(json?.error?.message ?? "Não foi possível enviar sua resposta.");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!editing && response !== "pending") {
    const copy = responseCopy[response];
    return (
      <TicketCard notchTop={60} className="animate-fade-up p-7 text-center">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-faint">
          Olá, {guestName}
        </p>
        <div
          className={cn(
            "animate-stamp mx-auto mt-4 w-fit -rotate-3 rounded-xl border-[3px] px-5 py-2.5 font-display text-lg",
            copy.tone,
          )}
        >
          {copy.label}
        </div>

        {response === "yes" && initialCompanions.length > 0 && (
          <p className="mt-4 text-sm text-ink-muted">
            Com você: {initialCompanions.map((c) => c.name).join(", ")}
          </p>
        )}
        {response === "yes" && askDietary && initialDietary && (
          <p className="mt-2 text-sm text-ink-muted">Restrição alimentar: {initialDietary}</p>
        )}

        {credentialUrl && response === "yes" && (
          <a
            href={credentialUrl}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/90"
          >
            <TicketIcon width={16} height={16} />
            Ver {initialCompanions.length > 0 ? "credenciais" : "minha credencial"}
          </a>
        )}

        <TicketDivider className="my-6" />

        <p className="text-sm text-ink-muted">Mudou alguma coisa?</p>
        {error && <p className="mt-3 text-sm text-clay">{error}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button type="button" variant="secondary" disabled={submitting} onClick={() => setEditing(true)}>
            {response === "yes" ? "Alterar resposta" : "Quero ir"}
          </Button>
          {response === "yes" && (
            <Button type="button" variant="secondary" disabled={submitting} onClick={() => send("no")}>
              Não vou mais
            </Button>
          )}
        </div>
      </TicketCard>
    );
  }

  return (
    <TicketCard notchTop={60} className="p-6 sm:p-7">
      <h2 className="font-display text-lg text-ink">Você vai, {guestName}?</h2>

      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          send("yes");
        }}
      >
        {askAge && (
          <div className="mb-5">
            <AgeField
              id="guest-age"
              label="Sua idade"
              value={age}
              onChange={setAge}
              disabled={submitting}
              hint="Na data do evento. O organizador usa para saber quantos adultos e crianças vão."
            />
          </div>
        )}

        {companionsAllowed > 0 && (
          <>
            <p className="mb-3 text-sm text-ink-muted">
              Seu convite inclui {companionsAllowed === 1 ? "1 acompanhante" : `até ${companionsAllowed} acompanhantes`}.
              Informe o nome de quem vai com você.
            </p>
            <CompanionFields
              companions={companions}
              onChange={setCompanions}
              max={companionsAllowed}
              askAge={askAge}
              disabled={submitting}
            />
            <TicketDivider className="my-5" />
          </>
        )}

        {askDietary && (
          <div className="mb-5">
            <DietaryField
              id="guest-dietary"
              value={dietary}
              onChange={setDietary}
              disabled={submitting}
              withCompanions={companionsAllowed > 0}
            />
          </div>
        )}

        {error && (
          <p className="mb-4 rounded-xl border border-clay/30 bg-clay-light px-3.5 py-2 text-sm text-clay">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={submitting} className="flex-1">
            {submitting ? "Enviando…" : "Vou comparecer"}
          </Button>
          {response !== "no" && (
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              className="flex-1"
              onClick={() => send("no")}
            >
              Não vou
            </Button>
          )}
        </div>
        {response !== "pending" && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="mt-3 w-full text-center text-xs font-semibold text-ink-muted hover:text-ink"
          >
            Voltar
          </button>
        )}
      </form>
    </TicketCard>
  );
}
