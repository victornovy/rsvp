"use client";

import { useState } from "react";
import type { GuestRow } from "@/lib/guest-rows";
import { Button } from "@/components/ui/Button";
import {
  AgeField,
  CompanionFields,
  parseAge,
  toCompanionPayload,
  type CompanionDraft,
} from "@/components/CompanionFields";
import { useToast } from "@/components/ui/Toast";

const linkButton =
  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-ink-muted underline decoration-dotted underline-offset-2 hover:text-ink disabled:opacity-40";
const inputClass =
  "w-full rounded-2xl border border-line bg-card px-3.5 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-guava";

/**
 * Ações do organizador sobre um convite (modo lista): copiar o link
 * pessoal, confirmar ou recusar no lugar do convidado, editar, cancelar e
 * gerar link novo. As regras (lotação, cota, cancelamento, revogação de QR)
 * são do servidor e do banco; aqui só mostramos o erro que voltar.
 */
export function InviteActions({
  eventId,
  invite,
  companions: confirmedCompanions,
  inviteLink,
  onChanged,
  askAge = false,
  companionQuota,
}: {
  eventId: string;
  invite: GuestRow;
  /** Acompanhantes confirmados hoje. */
  companions: { name: string; age: number | null }[];
  inviteLink: string;
  onChanged: () => void;
  /** O evento pede idade — aqui é opcional (o organizador pode não saber). */
  askAge?: boolean;
  /** Cota que vale (a do convite ou, sem ela, o padrão do evento). */
  companionQuota: number;
}) {
  const toast = useToast();
  const [panel, setPanel] = useState<"confirm" | "edit" | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const toDrafts = () =>
    confirmedCompanions.map((c) => ({ name: c.name, age: c.age === null ? "" : String(c.age) }));
  const [companions, setCompanions] = useState<CompanionDraft[]>(toDrafts);
  const [age, setAge] = useState(invite.age === null ? "" : String(invite.age));
  const [name, setName] = useState(invite.name);
  const [contact, setContact] = useState(invite.contact ?? "");
  const [quota, setQuota] = useState(companionQuota);
  const cancelled = Boolean(invite.cancelled_at);
  const base = `/api/events/${eventId}/invites/${invite.id}`;

  async function call(path: string, body: unknown, success: string, method = "POST") {
    setBusy(true);
    try {
      const res = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        toast.error(json?.error?.message ?? "Não foi possível concluir.");
        return false;
      }
      toast.success(success);
      setPanel(null);
      onChanged();
      return true;
    } catch {
      toast.error("Erro de conexão. Tente novamente.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
    } catch {
      toast.error("Não foi possível copiar. Copie manualmente: " + inviteLink);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function openConfirm() {
    setCompanions(toDrafts());
    setAge(invite.age === null ? "" : String(invite.age));
    setPanel(panel === "confirm" ? null : "confirm");
  }

  function confirmPresence(e: React.FormEvent) {
    e.preventDefault();
    call(
      `${base}/response`,
      {
        response: "yes",
        age: askAge ? parseAge(age) : null,
        companions: toCompanionPayload(companions, askAge),
      },
      `${invite.name} confirmado(a).`,
    );
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    call(
      base,
      { name: name.trim(), contact: contact.trim() || null, companions_allowed: quota },
      "Convite atualizado.",
      "PATCH",
    );
  }

  function toggleCancel() {
    const question = cancelled
      ? `Reabrir o convite de ${invite.name}? Ele volta a poder confirmar presença.`
      : `Cancelar o convite de ${invite.name}? A presença e os QRs deste convite deixam de valer.`;
    if (!window.confirm(question)) return;
    call(`${base}/cancel`, { cancelled: !cancelled }, cancelled ? "Convite reaberto." : "Convite cancelado.");
  }

  function newLink() {
    if (
      !window.confirm(
        `Gerar um link novo para ${invite.name}? O link atual para de funcionar e os QRs já emitidos são trocados.`,
      )
    )
      return;
    call(`${base}/new-link`, undefined, "Link novo gerado. Envie de novo para o convidado.");
  }

  return (
    <div className="mt-1.5">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
        {!cancelled && (
          <>
            <button type="button" className={linkButton} onClick={copyLink}>
              {copied ? "link copiado" : "copiar link"}
            </button>
            <button type="button" className={linkButton} disabled={busy} onClick={openConfirm}>
              {invite.response === "yes" ? "alterar presença" : "confirmar"}
            </button>
            {invite.response !== "no" && (
              <button
                type="button"
                className={linkButton}
                disabled={busy}
                onClick={() => call(`${base}/response`, { response: "no" }, `${invite.name} marcado(a) como "não vai".`)}
              >
                recusar
              </button>
            )}
            <button type="button" className={linkButton} disabled={busy} onClick={() => setPanel(panel === "edit" ? null : "edit")}>
              editar
            </button>
            <button type="button" className={linkButton} disabled={busy} onClick={newLink}>
              novo link
            </button>
          </>
        )}
        <button type="button" className={`${linkButton} hover:text-clay`} disabled={busy} onClick={toggleCancel}>
          {cancelled ? "reabrir convite" : "cancelar convite"}
        </button>
      </div>

      {panel === "confirm" && (
        <form onSubmit={confirmPresence} className="mt-3 space-y-3 rounded-2xl bg-paper p-3.5">
          <p className="text-xs text-ink-muted">
            Confirmar a presença de <strong className="text-ink">{invite.name}</strong> no lugar
            do convidado.
          </p>
          {askAge && (
            <AgeField
              id={`age-${invite.id}`}
              label={`Idade de ${invite.name} (opcional)`}
              value={age}
              onChange={setAge}
              disabled={busy}
            />
          )}
          <CompanionFields
            companions={companions}
            onChange={setCompanions}
            max={companionQuota}
            askAge={askAge}
            disabled={busy}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              Confirmar presença
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPanel(null)}>
              Fechar
            </Button>
          </div>
        </form>
      )}

      {panel === "edit" && (
        <form onSubmit={saveEdit} className="mt-3 space-y-2 rounded-2xl bg-paper p-3.5">
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Nome
            <input required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            WhatsApp
            <input inputMode="tel" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Opcional" className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Acompanhantes permitidos
            <input
              type="number"
              min={0}
              max={10}
              value={quota}
              onChange={(e) => setQuota(Math.min(10, Math.max(0, Math.trunc(Number(e.target.value) || 0))))}
              className={`${inputClass} mt-1 w-24`}
            />
          </label>
          <div className="flex gap-2 pt-1">
            <Button type="submit" size="sm" disabled={busy}>
              Salvar
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPanel(null)}>
              Fechar
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
