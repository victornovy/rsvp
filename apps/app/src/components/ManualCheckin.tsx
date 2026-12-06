"use client";

import { useEffect, useState } from "react";
import { GateResult, playFeedback, toGateOutcome, type GateOutcome } from "@/components/GateResult";

interface Match {
  id: string;
  name: string;
  main_guest_name: string | null;
  status: "active" | "used";
}

/**
 * Entrada manual na portaria: busca por nome (mín. 3 letras, até 5
 * resultados, só quem está confirmado) e libera a entrada consumindo a mesma
 * credencial do QR. É a exceção para quem não tem o QR — por isso pede para
 * conferir o documento antes.
 */
export function ManualCheckin({ linkToken }: { linkToken: string }) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Match | null>(null);
  const [checking, setChecking] = useState(false);
  const [outcome, setOutcome] = useState<GateOutcome | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setMatches(null);
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/validate/${linkToken}/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const json = res.ok ? await res.json() : null;
        if (json?.result === "link_invalid" || json?.result === "manual_disabled") {
          setOutcome({ kind: "link_invalid" });
          return;
        }
        setMatches(json?.result === "ok" ? (json.guests as Match[]) : []);
      } catch {
        // busca cancelada ou sem conexão: mantém o que estava na tela
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, linkToken]);

  async function admit(match: Match) {
    setChecking(true);
    try {
      const res = await fetch(`/api/validate/${linkToken}/checkin-manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guest_id: match.id }),
      });
      const result = res.ok ? toGateOutcome(await res.json(), true) : ({ kind: "invalid" } as const);
      setOutcome(result);
      playFeedback(result.kind === "valid");
    } catch {
      setOutcome({ kind: "invalid" });
      playFeedback(false);
    } finally {
      setChecking(false);
    }
  }

  function next() {
    setOutcome(null);
    setSelected(null);
    setMatches(null);
    setQuery("");
  }

  return (
    <div>
      <label htmlFor="manual-search" className="sr-only">
        Nome do convidado
      </label>
      <input
        id="manual-search"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(null);
        }}
        placeholder="Digite o nome (mín. 3 letras)"
        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-base text-white placeholder:text-white/40 focus:border-white/40"
      />

      <div className="mt-4 space-y-2">
        {searching && <p className="text-center text-xs text-white/50">Buscando…</p>}
        {!searching && matches?.length === 0 && (
          <p className="text-center text-sm text-white/60">
            Ninguém confirmado com esse nome. Sem confirmação, a entrada não é liberada.
          </p>
        )}
        {matches?.map((match) => (
          <div key={match.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-white">{match.name}</p>
                {match.main_guest_name && (
                  <p className="truncate text-xs text-white/50">acompanhante de {match.main_guest_name}</p>
                )}
              </div>
              {match.status === "used" ? (
                <span className="shrink-0 rounded-full bg-amber/20 px-3 py-1 text-xs font-semibold text-amber">
                  já entrou
                </span>
              ) : selected?.id === match.id ? null : (
                <button
                  type="button"
                  onClick={() => setSelected(match)}
                  className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink active:scale-95"
                >
                  Liberar
                </button>
              )}
            </div>

            {selected?.id === match.id && (
              <div className="mt-3 rounded-xl bg-white/10 p-3">
                <p className="text-sm text-white">
                  Confira um documento com foto antes de liberar <strong>{match.name}</strong>.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={checking}
                    onClick={() => admit(match)}
                    className="flex-1 rounded-full bg-mint px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {checking ? "Liberando…" : "Documento conferido, liberar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-full px-4 py-2.5 text-sm font-semibold text-white/70"
                  >
                    Voltar
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {outcome && <GateResult outcome={outcome} onNext={next} />}
    </div>
  );
}
