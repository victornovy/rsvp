"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { PlusIcon } from "@/components/icons";
import { useToast } from "@/components/ui/Toast";

const inputClass =
  "w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-guava";
const MAX_PER_SEND = 200;

interface DraftInvite {
  name: string;
  contact: string | null;
}

/**
 * Uma pessoa por linha: `Nome, telefone` (também aceita `;` ou tab). O
 * telefone é opcional; o servidor normaliza e recusa o que não parece
 * telefone.
 */
export function parseInviteList(text: string): DraftInvite[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const match = /^(.*?)[,;\t]\s*(.*)$/.exec(line);
      const name = (match ? match[1] : line).trim();
      const contact = match ? match[2].trim() : "";
      return { name, contact: contact || null };
    })
    .filter((invite) => invite.name.length > 0);
}

/** Cadastro de convites do modo lista: um a um ou colando uma lista. */
export function InviteManager({
  eventId,
  defaultCompanions,
  onAdded,
}: {
  eventId: string;
  defaultCompanions: number;
  onAdded: () => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"single" | "paste">("single");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [companions, setCompanions] = useState(defaultCompanions);
  const [pasted, setPasted] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = mode === "paste" ? parseInviteList(pasted) : [];

  async function send(invites: { name: string; contact: string | null; companions_allowed: number }[]) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${eventId}/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invites }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "Não foi possível cadastrar.");
        return false;
      }
      toast.success(
        invites.length === 1 ? "Convite cadastrado." : `${invites.length} convites cadastrados.`,
      );
      onAdded();
      return true;
    } catch {
      setError("Erro de conexão. Tente novamente.");
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function addSingle(e: React.FormEvent) {
    e.preventDefault();
    const ok = await send([
      { name: name.trim(), contact: contact.trim() || null, companions_allowed: companions },
    ]);
    if (ok) {
      setName("");
      setContact("");
    }
  }

  async function addPasted() {
    if (parsed.length > MAX_PER_SEND) {
      setError(`No máximo ${MAX_PER_SEND} convidados por vez. Divida a lista em partes.`);
      return;
    }
    const ok = await send(parsed.map((invite) => ({ ...invite, companions_allowed: companions })));
    if (ok) setPasted("");
  }

  const tabClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold transition ${
      active ? "bg-ink text-white" : "text-ink-muted hover:text-ink"
    }`;

  return (
    <div className="mb-5 rounded-card border border-line bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">Adicionar convidados</p>
        <div className="flex gap-1" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "single"} className={tabClass(mode === "single")} onClick={() => setMode("single")}>
            Um por vez
          </button>
          <button type="button" role="tab" aria-selected={mode === "paste"} className={tabClass(mode === "paste")} onClick={() => setMode("paste")}>
            Colar lista
          </button>
        </div>
      </div>

      {mode === "single" ? (
        <form onSubmit={addSingle} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <label className="sr-only" htmlFor="invite-name">Nome</label>
          <input
            id="invite-name"
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome"
            className={inputClass}
          />
          <label className="sr-only" htmlFor="invite-contact">WhatsApp (opcional)</label>
          <input
            id="invite-contact"
            inputMode="tel"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="WhatsApp (opcional)"
            className={inputClass}
          />
          <Button type="submit" disabled={submitting || !name.trim()}>
            <PlusIcon width={15} height={15} />
            Adicionar
          </Button>
        </form>
      ) : (
        <div className="mt-4">
          <label className="sr-only" htmlFor="invite-paste">Lista de convidados</label>
          <textarea
            id="invite-paste"
            rows={5}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={"Uma pessoa por linha:\nMaria Souza, (11) 99999-0000\nJoão Lima"}
            className={inputClass}
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-ink-muted">
              {parsed.length === 0
                ? "Nome e, se quiser, o WhatsApp separado por vírgula."
                : `${parsed.length} convidado${parsed.length === 1 ? "" : "s"} na lista`}
            </p>
            <Button type="button" size="sm" disabled={submitting || parsed.length === 0} onClick={addPasted}>
              Cadastrar {parsed.length > 0 ? parsed.length : ""}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
        <label htmlFor="invite-companions">Acompanhantes por convite:</label>
        <input
          id="invite-companions"
          type="number"
          min={0}
          max={10}
          value={companions}
          onChange={(e) => setCompanions(Math.min(10, Math.max(0, Math.trunc(Number(e.target.value) || 0))))}
          className="w-16 rounded-full border border-line bg-card px-3 py-1 text-xs text-ink focus:border-guava"
        />
      </div>

      {error && (
        <p className="mt-3 rounded-xl border border-clay/30 bg-clay-light px-3.5 py-2 text-sm text-clay">
          {error}
        </p>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
        Cadastre só quem você conhece e pretende convidar. Os telefones servem apenas para enviar o
        convite deste evento.
      </p>
    </div>
  );
}
