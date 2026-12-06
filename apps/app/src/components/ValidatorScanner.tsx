"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { GateResult, playFeedback, toGateOutcome, type GateOutcome } from "@/components/GateResult";

type ScanState =
  | { kind: "scanning" }
  | { kind: "checking" }
  | { kind: "result"; outcome: GateOutcome }
  | { kind: "camera_error"; message: string };

const READER_ID = "qr-reader";

export function ValidatorScanner({ linkToken }: { linkToken: string }) {
  const [state, setState] = useState<ScanState>({ kind: "scanning" });
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    const scanner = new Html5Qrcode(READER_ID);
    scannerRef.current = scanner;
    let cancelled = false;

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          void handleScan(decodedText);
        },
        () => {
          // Disparado a cada frame sem QR legível — comportamento normal, ignora.
        },
      )
      .catch((err) => {
        if (!cancelled) {
          setState({
            kind: "camera_error",
            message: err instanceof Error ? err.message : "Não foi possível acessar a câmera.",
          });
        }
      });

    return () => {
      cancelled = true;
      scanner
        .stop()
        .then(() => scanner.clear())
        .catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkToken]);

  async function handleScan(qrToken: string) {
    if (processingRef.current) return;
    processingRef.current = true;
    scannerRef.current?.pause(true);
    setState({ kind: "checking" });

    try {
      const res = await fetch(`/api/validate/${linkToken}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_token: qrToken }),
      });
      const json = await res.json();

      if (!res.ok) {
        setState({ kind: "result", outcome: { kind: "invalid" } });
        playFeedback(false);
        return;
      }

      const outcome = toGateOutcome(json);
      setState({ kind: "result", outcome });
      playFeedback(outcome.kind === "valid");
    } catch {
      setState({ kind: "result", outcome: { kind: "invalid" } });
      playFeedback(false);
    }
  }

  function next() {
    processingRef.current = false;
    setState({ kind: "scanning" });
    scannerRef.current?.resume();
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-card border border-white/10 bg-black">
        <div id={READER_ID} className="[&_video]:w-full" />
        {state.kind === "checking" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <p className="font-mono text-xs uppercase tracking-widest text-white">Verificando…</p>
          </div>
        )}
      </div>
      <p className="mt-4 text-center text-xs text-white/50">
        Aponte a câmera para o QR do convidado.
      </p>

      {state.kind === "camera_error" && (
        <div className="mt-6 rounded-2xl border border-clay/40 bg-clay-light px-4 py-3 text-center text-sm text-clay">
          <p>{state.message} Verifique a permissão de câmera do navegador.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 rounded-full bg-clay px-5 py-2 text-sm font-semibold text-white"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {state.kind === "result" && <GateResult outcome={state.outcome} onNext={next} />}
    </>
  );
}
