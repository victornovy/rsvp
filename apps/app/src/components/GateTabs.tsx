"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/cn";
import { ManualCheckin } from "@/components/ManualCheckin";

const ValidatorScanner = dynamic(
  () => import("@/components/ValidatorScanner").then((mod) => mod.ValidatorScanner),
  { ssr: false },
);

/**
 * Portaria: leitor de QR e, se o organizador ligou a entrada manual, a busca
 * por nome. Trocar de aba desmonta o leitor (desliga a câmera).
 */
export function GateTabs({ linkToken, manualEnabled }: { linkToken: string; manualEnabled: boolean }) {
  const [tab, setTab] = useState<"qr" | "manual">("qr");

  if (!manualEnabled) return <ValidatorScanner linkToken={linkToken} />;

  const tabClass = (active: boolean) =>
    cn(
      "flex-1 rounded-full py-2 text-sm font-semibold transition",
      active ? "bg-white text-ink" : "text-white/60 hover:text-white",
    );

  return (
    <>
      <div className="mb-5 flex gap-1 rounded-full bg-white/10 p-1" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "qr"} className={tabClass(tab === "qr")} onClick={() => setTab("qr")}>
          Ler QR
        </button>
        <button type="button" role="tab" aria-selected={tab === "manual"} className={tabClass(tab === "manual")} onClick={() => setTab("manual")}>
          Buscar por nome
        </button>
      </div>
      {tab === "qr" ? <ValidatorScanner linkToken={linkToken} /> : <ManualCheckin linkToken={linkToken} />}
    </>
  );
}
