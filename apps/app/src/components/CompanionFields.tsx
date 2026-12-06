"use client";

import { PlusIcon, XIcon } from "@/components/icons";

const inputClass =
  "w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-guava";

/** Acompanhante sendo editado: a idade fica como texto até o envio. */
export interface CompanionDraft {
  name: string;
  age: string;
}

/**
 * Nomes (e, se o evento pede, idades) dos acompanhantes, até a cota do
 * convite. Usado pelo convidado (/c/:guestToken) e pelo organizador ao
 * confirmar no lugar dele.
 */
export function CompanionFields({
  companions,
  onChange,
  max,
  askAge = false,
  disabled,
}: {
  companions: CompanionDraft[];
  onChange: (companions: CompanionDraft[]) => void;
  max: number;
  askAge?: boolean;
  disabled?: boolean;
}) {
  if (max === 0) return null;

  function update(index: number, patch: Partial<CompanionDraft>) {
    onChange(companions.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Acompanhantes <span className="font-normal normal-case">(até {max})</span>
        </p>
        {companions.length < max && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange([...companions, { name: "", age: "" }])}
            className="flex items-center gap-1 text-xs font-semibold text-guava disabled:opacity-40"
          >
            <PlusIcon width={13} height={13} />
            Adicionar
          </button>
        )}
      </div>
      {companions.length > 0 && (
        <div className="mt-2.5 space-y-2">
          {companions.map((companion, index) => (
            <div key={index} className="flex gap-2">
              <label className="sr-only" htmlFor={`companion-${index}`}>
                Nome do acompanhante {index + 1}
              </label>
              <input
                id={`companion-${index}`}
                value={companion.name}
                disabled={disabled}
                maxLength={200}
                onChange={(e) => update(index, { name: e.target.value })}
                placeholder="Nome do acompanhante"
                className={inputClass}
              />
              {askAge && (
                <>
                  <label className="sr-only" htmlFor={`companion-age-${index}`}>
                    Idade do acompanhante {index + 1}
                  </label>
                  <input
                    id={`companion-age-${index}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={120}
                    value={companion.age}
                    disabled={disabled}
                    onChange={(e) => update(index, { age: e.target.value })}
                    placeholder="Idade"
                    className={`${inputClass} w-24 shrink-0 px-3`}
                  />
                </>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(companions.filter((_, i) => i !== index))}
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl border border-line text-ink-faint transition hover:border-clay/40 hover:text-clay"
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

/** Texto do campo → idade (ou null se vazio/inválido). */
export function parseAge(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 120 ? n : null;
}

/** Só os acompanhantes com nome, prontos para a API. */
export function toCompanionPayload(companions: CompanionDraft[], askAge: boolean) {
  return companions
    .map((c) => ({ name: c.name.trim(), age: askAge ? parseAge(c.age) : null }))
    .filter((c) => c.name.length > 0);
}

/** Campo de idade do titular. */
export function AgeField({
  id,
  label,
  value,
  onChange,
  disabled,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={120}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} mt-1.5 w-28`}
      />
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}
