"use client";

import { cn } from "@/lib/cn";
import { PlusIcon, XIcon } from "@/components/icons";

const inputClass =
  "w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-guava";

/**
 * Nomes dos acompanhantes, até a cota do convite. Usado pelo convidado
 * (/c/:guestToken) e pelo organizador ao confirmar no lugar dele.
 */
export function CompanionFields({
  names,
  onChange,
  max,
  disabled,
}: {
  names: string[];
  onChange: (names: string[]) => void;
  max: number;
  disabled?: boolean;
}) {
  if (max === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Acompanhantes <span className="font-normal normal-case">(até {max})</span>
        </p>
        {names.length < max && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange([...names, ""])}
            className="flex items-center gap-1 text-xs font-semibold text-guava disabled:opacity-40"
          >
            <PlusIcon width={13} height={13} />
            Adicionar
          </button>
        )}
      </div>
      {names.length > 0 && (
        <div className="mt-2.5 space-y-2">
          {names.map((name, index) => (
            <div key={index} className="flex gap-2">
              <label className="sr-only" htmlFor={`companion-${index}`}>
                Nome do acompanhante {index + 1}
              </label>
              <input
                id={`companion-${index}`}
                value={name}
                disabled={disabled}
                maxLength={200}
                onChange={(e) => onChange(names.map((n, i) => (i === index ? e.target.value : n)))}
                placeholder="Nome do acompanhante"
                className={inputClass}
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(names.filter((_, i) => i !== index))}
                className={cn(
                  "flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl border border-line text-ink-faint transition hover:border-clay/40 hover:text-clay",
                )}
                aria-label="Remover acompanhante"
              >
                <XIcon width={15} height={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Só os nomes preenchidos, sem espaços nas pontas. */
export function filledNames(names: string[]) {
  return names.map((n) => n.trim()).filter((n) => n.length > 0);
}
